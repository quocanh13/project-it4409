"""Terrain tools for the Highlands map pipeline. Python 3 standard library only.

Import from any script in tools/mapgen (or a subfolder) after adding tools/mapgen to sys.path:

    import sys; sys.path.insert(0, "tools/mapgen")
    import terrain_tools as T

Heights: -1 water, 0 ground, 1 plateau, 2 high plateau. Grids are lists of rows (grid[y][x]).
Rules and object/stair geometry come from common.py (read-only); validate.py is the final judge.

Intended workflow (see terrain_tools_demo.py for a runnable 250x250 example):

    W, H = 250, 250
    grid = T.new_grid(W, H)                                   # all water
    noise = T.value_noise(W, H, cell=45, seed=7, octaves=3)   # smooth 0..1 noise
    blob = T.blob_mask(W, H, (W - 1) / 2, H / 2, 110, 70, seed=2)   # island outline, centred
    island = [[blob[y][x] and noise[y][x] > 0.2 and x < W // 2 for x in range(W)] for y in range(H)]
    T.paint(grid, island, 0)                                  # level-0 ground, left half only
    T.paint(grid, T.blob_mask(W, H, 70, 125, 14, 12, seed=1), 1, only_where={0})   # plateau on ground
    T.mirror_lr(grid)                                         # left half -> right half
    T.enforce_rules(grid)                                     # border, 2-step, 2x2 thickness, symmetry
    stairs = []
    for comp in T.plateau_components(grid, 1):
        if not any(x < W // 2 for x, _ in comp):
            continue                                          # the mirror component is handled with its twin
        cx = sum(x for x, _ in comp) / len(comp)
        cy = sum(y for _, y in comp) / len(comp)
        near = min(comp, key=lambda c: (c[0] - cx) ** 2 + (c[1] - cy) ** 2)
        s = T.nearest_stair(grid, 1, near, stairs, side="left", component=comp)
        if s:
            stairs += [s, T.mirror_stair(s, W)]
    spawns = [{"player": 1, "x": 25, "y": 125}, {"player": 2, "x": W - 26, "y": 125}]
    for sp in spawns:
        T.clear_square(grid, sp["x"], sp["y"], 4, 0)          # flat 9x9 base
    start = (spawns[0]["x"], spawns[0]["y"])
    T.remove_unreachable(grid, stairs, start)                 # start must be on the main landmass
    T.enforce_rules(grid)                                     # re-run after removing regions
    problems = T.check_terrain(grid, stairs, spawns)          # [] = passes validate.py checks 01-15
    # One pass is not always enough: repeat clear_square -> remove_unreachable -> enforce_rules and
    # drop the stairs check_terrain flags until it is empty (terrain_tools_demo.py has the full loop).
    T.save("tools/mapgen/out/example", grid, stairs, spawns)  # not data/: that belongs to the designer
    print(T.ascii_preview(grid, stairs, spawns))
"""
import math
import os
import random
import sys
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import game.tools.mapgen.common as C  # noqa: E402  (shared contract, read-only)

DIRS4 = ((1, 0), (-1, 0), (0, 1), (0, -1))


def _isint(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _fmt(items, limit=8):
    items = list(items)
    shown = ", ".join(str(i) for i in items[:limit])
    if len(items) > limit:
        shown += f", ... and {len(items) - limit} more"
    return shown


# ---------------------------------------------------------------- grids and shapes
def new_grid(w, h, fill=-1):
    """h rows of w cells, all `fill` (default water)."""
    return [[fill] * w for _ in range(h)]


def value_noise(w, h, cell, seed, octaves=1):
    """Smooth value noise in 0..1, returned as h rows of w floats.

    `cell` is the feature size in cells of the first octave; each further octave halves it and
    its amplitude. Deterministic for a given (seed, octaves).
    """
    if cell <= 0 or octaves < 1:
        raise ValueError("value_noise needs cell > 0 and octaves >= 1")
    out = [[0.0] * w for _ in range(h)]
    amp, total = 1.0, 0.0
    for o in range(octaves):
        c = max(1.0, cell / (2 ** o))
        rng = random.Random(f"value_noise:{seed}:{o}")
        gw, gh = int(w / c) + 3, int(h / c) + 3
        lat = [[rng.random() for _ in range(gw)] for _ in range(gh)]
        xi, xt = [], []
        for x in range(w):
            fx = x / c
            i = int(fx)
            t = fx - i
            xi.append(i)
            xt.append(t * t * (3 - 2 * t))
        for y in range(h):
            fy = y / c
            j = int(fy)
            t = fy - j
            ty = t * t * (3 - 2 * t)
            r0, r1 = lat[j], lat[j + 1]
            row = out[y]
            for x in range(w):
                i, tx = xi[x], xt[x]
                a = r0[i] + (r0[i + 1] - r0[i]) * tx
                b = r1[i] + (r1[i + 1] - r1[i]) * tx
                row[x] += amp * (a + (b - a) * ty)
        total += amp
        amp *= 0.5
    return [[v / total for v in row] for row in out]


def blob_mask(w, h, cx, cy, rx, ry, seed=0, wobble=0.25):
    """Bool grid (h rows of w): an ellipse (cx, cy, rx, ry) whose radius varies with the angle.

    The outline is jittered by 4 seeded harmonics (k = 2..5). `wobble` is the maximum radius
    deviation of the first harmonic (keep it <= 0.4 so the outline stays star-shaped).
    """
    if rx <= 0 or ry <= 0:
        raise ValueError("blob radii must be positive")
    rng = random.Random(f"blob:{seed}")
    harm = []
    for k in (2, 3, 4, 5):
        amp = wobble * rng.uniform(0.5, 1.0) / (k - 1)
        harm.append((k, amp, rng.uniform(0, 2 * math.pi)))
    m = [[False] * w for _ in range(h)]
    x0 = max(0, int(math.floor(cx - rx - 2)))
    x1 = min(w - 1, int(math.ceil(cx + rx + 2)))
    y0 = max(0, int(math.floor(cy - ry - 2)))
    y1 = min(h - 1, int(math.ceil(cy + ry + 2)))
    for y in range(y0, y1 + 1):
        dy = (y - cy) / ry
        row = m[y]
        for x in range(x0, x1 + 1):
            dx = (x - cx) / rx
            r = math.hypot(dx, dy)
            if r == 0:
                row[x] = True
                continue
            th = math.atan2(dy, dx)
            t = 1.0 + sum(a * math.sin(k * th + ph) for k, a, ph in harm)
            row[x] = r <= t
    return m


def paint(grid, mask, value, only_where=None):
    """Set grid cells to `value` where mask is True. If only_where is given, only cells whose
    current value is in that set are changed. Modifies grid in place and returns it."""
    for y, mrow in enumerate(mask):
        g = grid[y]
        for x, on in enumerate(mrow):
            if on and (only_where is None or g[x] in only_where):
                g[x] = value
    return grid


def raise_where(grid, mask, level):
    """Where mask is True, set cell to max(current, level). In place; returns grid."""
    for y, mrow in enumerate(mask):
        g = grid[y]
        for x, on in enumerate(mrow):
            if on and g[x] < level:
                g[x] = level
    return grid


def mirror_lr(grid):
    """Copy the left half onto the right half in place so grid[y][x] == grid[y][w-1-x]."""
    for row in grid:
        w = len(row)
        for x in range(w // 2):
            row[w - 1 - x] = row[x]
    return grid


def clear_square(grid, cx, cy, half, value=0):
    """Set the (2*half+1)^2 square centred on (cx, cy) to `value` (clipped to the map)."""
    H, W = len(grid), len(grid[0])
    for y in range(max(0, cy - half), min(H, cy + half + 1)):
        for x in range(max(0, cx - half), min(W, cx + half + 1)):
            grid[y][x] = value
    return grid


# ---------------------------------------------------------------- rule enforcement
def _rows_ge(grid, level):
    """Row bitmasks of cells with height >= level (bit x = column x)."""
    rows = []
    for row in grid:
        v = 0
        for x, h in enumerate(row):
            if h >= level:
                v |= 1 << x
        rows.append(v)
    return rows


def _covered_rows(rows):
    """Row bitmasks of cells that lie in a fully-inside 2x2 block of `rows`."""
    H = len(rows)
    cov = [0] * H
    for y in range(H - 1):
        a = rows[y] & rows[y + 1]
        a2 = a & (a >> 1)          # bit x: cells x and x+1 are set in both rows
        c = a2 | (a2 << 1)
        if c:
            cov[y] |= c
            cov[y + 1] |= c
    return cov


def _bits(v):
    while v:
        low = v & -v
        yield low.bit_length() - 1
        v ^= low


def _can_raise(grid, x, y, level, border):
    """True if raising (x, y) to `level` keeps step rules and gives it a 2x2 land block."""
    H, W = len(grid), len(grid[0])
    if not (border <= x < W - border and border <= y < H - border):
        return False
    for dx, dy in DIRS4:
        n = grid[y + dy][x + dx]
        if n == C.WATER:
            if level > C.MAX_SHORE_LEVEL:
                return False
        elif n < level - 1 or n > level + 1:
            return False
    for ox in (-1, 0):
        for oy in (-1, 0):
            ok = True
            for i in (0, 1):
                for j in (0, 1):
                    cx, cy = x + ox + i, y + oy + j
                    if (cx, cy) != (x, y) and grid[cy][cx] < level:
                        ok = False
            if ok:
                return True
    return False


def _enforce_pass(grid, border):
    """One parallel repair pass. Returns True if anything changed."""
    H, W = len(grid), len(grid[0])
    changed = False
    for y in range(H):
        row = grid[y]
        for x in range(W):
            if (x < border or x >= W - border or y < border or y >= H - border) and row[x] != C.WATER:
                row[x] = C.WATER
                changed = True

    lower = {}   # cell -> target height (min over all requests)
    raise_ = {}  # cell -> target height (only applied if the cell is not lowered)

    def want_lower(x, y, v):
        k = (x, y)
        if k not in lower or v < lower[k]:
            lower[k] = v

    # check 02: water never touches 2; land neighbours differ by at most 1
    for y in range(H):
        row = grid[y]
        for x in range(W):
            a = row[x]
            for nx, ny in ((x + 1, y), (x, y + 1)):
                if nx >= W or ny >= H:
                    continue
                b = grid[ny][nx]
                if a == C.WATER and b > C.MAX_SHORE_LEVEL:
                    want_lower(nx, ny, C.MAX_SHORE_LEVEL)
                elif b == C.WATER and a > C.MAX_SHORE_LEVEL:
                    want_lower(x, y, C.MAX_SHORE_LEVEL)
                elif a != C.WATER and b != C.WATER and abs(a - b) > 1:
                    if a > b:
                        want_lower(x, y, b + 1)
                    else:
                        want_lower(nx, ny, a + 1)

    # check 03: every mask(height >= L) and its complement must lie in full 2x2 blocks
    full = (1 << W) - 1
    for L in range(C.MAX_LEVEL + 1):
        M = _rows_ge(grid, L)
        cov = _covered_rows(M)
        for y in range(H):
            for x in _bits(M[y] & ~cov[y]):      # thin land: drop it one level
                want_lower(x, y, grid[y][x] - 1)
        N = [full ^ m for m in M]
        covN = _covered_rows(N)
        for y in range(H):
            for x in _bits(N[y] & ~covN[y]):     # thin gap
                h = grid[y][x]
                if h == L - 1 and _can_raise(grid, x, y, L, border):
                    raise_[(x, y)] = L           # fill it up to the surrounding level
                else:                            # widen the gap: drop the land around it
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            nx, ny = x + dx, y + dy
                            if 0 <= nx < W and 0 <= ny < H and grid[ny][nx] >= L:
                                want_lower(nx, ny, grid[ny][nx] - 1)

    for (x, y), v in lower.items():
        if v < grid[y][x]:
            grid[y][x] = v
            changed = True
    # A raise was justified by its 2x2 support cells as they are now; if one of them is lowered in
    # this same pass the justification is void, so the raise waits for a later pass (otherwise two
    # cells can swap back and forth forever). A skipped raise always comes with a lowering, so a
    # pass that changes nothing still means the grid is valid.
    for (x, y), v in raise_.items():
        if (x, y) in lower or grid[y][x] >= v:
            continue
        if any((x + dx, y + dy) in lower for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
            continue
        grid[y][x] = v
        changed = True
    return changed


def check_grid(grid, border=1):
    """Grid-only rules (validate.py checks 02, 03, 04). Returns a list of messages, [] if clean."""
    H, W = len(grid), len(grid[0])
    msgs = []
    bad_water, bad_step, bad_val = [], [], []
    for y in range(H):
        for x in range(W):
            if grid[y][x] not in C.HEIGHT_TO_CHAR:
                bad_val.append((x, y))
            for nx, ny in ((x + 1, y), (x, y + 1)):
                if nx < W and ny < H:
                    a, b = grid[y][x], grid[ny][nx]
                    if min(a, b) == -1 and max(a, b) > C.MAX_SHORE_LEVEL:
                        bad_water.append((x, y))
                    elif a != -1 and b != -1 and abs(a - b) > 1:
                        bad_step.append((x, y))
    if bad_val:
        msgs.append(f"check 01: invalid height values at {_fmt(bad_val)}")
    if bad_water:
        msgs.append(f"check 02: water touches height > {C.MAX_SHORE_LEVEL} at {_fmt(bad_water)}")
    if bad_step:
        msgs.append(f"check 02: height differs by more than 1 at {_fmt(bad_step)}")
    for L in range(C.MAX_LEVEL + 1):
        for kind in ("ge", "lt"):
            if kind == "ge":
                m = [[grid[y][x] >= L for x in range(W)] for y in range(H)]
            else:
                m = [[grid[y][x] < L for x in range(W)] for y in range(H)]
            cov = [[False] * W for _ in range(H)]
            for y in range(H - 1):
                for x in range(W - 1):
                    if m[y][x] and m[y][x + 1] and m[y + 1][x] and m[y + 1][x + 1]:
                        for cx, cy in ((x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)):
                            cov[cy][cx] = True
            thin = [(x, y) for y in range(H) for x in range(W) if m[y][x] and not cov[y][x]]
            if thin:
                label = f"height>={L}" if kind == "ge" else f"height<{L}"
                msgs.append(f"check 03: {label} has 1-wide cells at {_fmt(thin)}")
    ring = [(x, y) for y in range(H) for x in range(W)
            if (x < border or x >= W - border or y < border or y >= H - border) and grid[y][x] != -1]
    if ring:
        msgs.append(f"check 04 (warn): outer ring must be water, land at {_fmt(ring)}")
    return msgs


def enforce_rules(grid, border=2, symmetric=True, max_iter=400):
    """Repairs grid in place until: outer `border` cells are water; no water touches 2 and no
    land step exceeds 1 (check 02); every height mask and its complement lie in full 2x2 blocks
    (check 03); and, if symmetric, grid[y][x] == grid[y][w-1-x] (the left half is authoritative).

    Each pass computes all repairs from a snapshot and applies them as min/max, so the result is
    mirror-symmetric whenever the input is. Heights only drop, except that thin water gaps can be
    filled up to the surrounding level. Raises RuntimeError if not stable after max_iter passes.
    """
    if border < 1:
        raise ValueError("enforce_rules needs border >= 1")
    for it in range(max_iter):
        if symmetric:
            mirror_lr(grid)
        if not _enforce_pass(grid, border):
            if symmetric:
                mirror_lr(grid)
            return grid
    left = check_grid(grid, border=1)[:3]
    raise RuntimeError(f"enforce_rules did not converge after {max_iter} passes; still: {left}")


# ---------------------------------------------------------------- plateaus and stairs
def plateau_components(grid, level):
    """4-connected components of mask(height >= level), as a list of sets of (x, y) cells."""
    H, W = len(grid), len(grid[0])
    seen = [[False] * W for _ in range(H)]
    comps = []
    for y in range(H):
        for x in range(W):
            if seen[y][x] or grid[y][x] < level:
                continue
            comp = set()
            q = deque([(x, y)])
            seen[y][x] = True
            while q:
                cx, cy = q.popleft()
                comp.add((cx, cy))
                for dx, dy in DIRS4:
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < W and 0 <= ny < H and not seen[ny][nx] and grid[ny][nx] >= level:
                        seen[ny][nx] = True
                        q.append((nx, ny))
            comps.append(comp)
    return comps


def _stair_cell_set(stairs):
    out = set()
    for s in stairs:
        out.update(C.stair_cells(s).values())
    return out


def stair_candidates(grid, level, stairs=()):
    """All legal stairs leading up to `level` (dicts {"x","y","side","to"}).

    A candidate passes common.stair_error, its three cells are not shared with and not
    4-adjacent to any cell of `stairs`, and its bottom cell has two walkable cells of height
    level-1 in a straight line outwards (west for "left", east for "right") and two south of it.
    """
    H, W = len(grid), len(grid[0])
    stairs = list(stairs)
    occ = _stair_cell_set(stairs)
    blocked = set(occ)
    for (x, y) in occ:
        for dx, dy in DIRS4:
            blocked.add((x + dx, y + dy))
    walk = C.walkable_grid(grid, stairs)
    out = []
    for py in range(H):
        for px in range(W):
            if grid[py][px] != level:
                continue
            for side in ("left", "right"):
                x = px - 1 if side == "left" else px + 1
                s = {"x": x, "y": py, "side": side, "to": level}
                if C.stair_error(grid, s) is not None:
                    continue
                cells = C.stair_cells(s)
                if any(c in blocked for c in cells.values()):
                    continue
                bx, by = cells["bottom"]
                d = -1 if side == "left" else 1
                ok = True
                for ax, ay in ((bx + d, by), (bx + 2 * d, by), (bx, by + 1), (bx, by + 2)):
                    if not (0 <= ax < W and 0 <= ay < H) or not walk[ay][ax] or grid[ay][ax] != level - 1:
                        ok = False
                        break
                if ok:
                    out.append(s)
    return out


def nearest_stair(grid, level, near, stairs=(), side=None, component=None):
    """The stair_candidates() entry whose plateau ('upper') cell is closest to `near` (x, y),
    optionally restricted to one side and to the cells of one plateau component (a set).
    Ties: smaller y, then x, then side. Returns a new dict, or None."""
    comp = set(component) if component is not None else None
    best, best_key = None, None
    for s in stair_candidates(grid, level, stairs):
        if side is not None and s["side"] != side:
            continue
        up = C.stair_cells(s)["upper"]
        if comp is not None and up not in comp:
            continue
        d = (up[0] - near[0]) ** 2 + (up[1] - near[1]) ** 2
        key = (d, s["y"], s["x"], s["side"])
        if best_key is None or key < best_key:
            best, best_key = s, key
    return dict(best) if best is not None else None


def mirror_stair(stair, w):
    """The stair mirrored left-right on a map of width w (side swapped)."""
    return {"x": w - 1 - stair["x"], "y": stair["y"],
            "side": "right" if stair["side"] == "left" else "left", "to": stair["to"]}


# ---------------------------------------------------------------- movement and reachability
def _bfs(grid, stairs, start, blocked=()):
    """BFS with the movement rules of common.neighbours (as validate.py's Nav, which also requires
    the endpoints of a stair to be walkable). Returns (dist, parent); empty if start is not walkable."""
    H, W = len(grid), len(grid[0])
    walk = C.walkable_grid(grid, stairs)
    for bx, by in blocked:
        if 0 <= bx < W and 0 <= by < H:
            walk[by][bx] = False
    sx, sy = start
    if not (0 <= sx < W and 0 <= sy < H) or not walk[sy][sx]:
        return {}, {}
    tops = {}
    for s in stairs:
        c = C.stair_cells(s)
        tops[c["top"]] = c
    dist = {start: 0}
    parent = {}
    q = deque([start])
    while q:
        cur = q.popleft()
        x, y = cur
        d = dist[cur] + 1
        if cur in tops:
            from_top = True
            cand = (tops[cur]["bottom"], tops[cur]["upper"])
        else:
            from_top = False
            cand = ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))
        h = grid[y][x]
        for n in cand:
            nx, ny = n
            if not (0 <= nx < W and 0 <= ny < H) or not walk[ny][nx] or n in dist:
                continue
            if not from_top:
                if n in tops:
                    if cur not in (tops[n]["bottom"], tops[n]["upper"]):
                        continue
                elif grid[ny][nx] != h:
                    continue
            dist[n] = d
            parent[n] = cur
            q.append(n)
    return dist, parent


def reachable(grid, stairs, start):
    """Set of cells (x, y) reachable from start under the common.neighbors rules. Empty set if
    start is not walkable. Fast: walkable grid is computed once per call."""
    return set(_bfs(grid, stairs, start)[0])


def unreachable(grid, stairs, start):
    """Walkable cells (common.walkable_grid) that reachable() does not reach."""
    walk = C.walkable_grid(grid, stairs)
    reach = reachable(grid, stairs, start)
    return {(x, y) for y, row in enumerate(walk) for x, ok in enumerate(row) if ok and (x, y) not in reach}


def remove_unreachable(grid, stairs, start, symmetric=True, max_rounds=8):
    """Makes every unreachable walkable region legal. Each region (same-height, 4-connected) is set
    to the most common height among its land neighbours other than its own height, or to water if
    it has none. Regions that contain a stair cell are left alone (drop those stairs first).
    With symmetric=True a cell is only changed when its mirror is unreachable too, so a region that
    is cut off on one side only is left as it is (check 14 reports it); the reachable side is never
    damaged. Everything not connected to `start` counts as unreachable, so start must lie on the
    main landmass; a start cut off from the rest of the map makes the repair flatten the rest.
    Returns the number of cells changed. Call enforce_rules() afterwards."""
    H, W = len(grid), len(grid[0])
    sx, sy = start
    total = 0
    for _ in range(max_rounds):
        walk = C.walkable_grid(grid, stairs)
        if not (0 <= sx < W and 0 <= sy < H) or not walk[sy][sx]:
            raise ValueError(f"start {start} is not walkable")
        reach = reachable(grid, stairs, start)
        unr = {(x, y) for y in range(H) for x in range(W) if walk[y][x] and (x, y) not in reach}
        if symmetric:
            # Only a cell whose mirror is unreachable too may be changed; otherwise the mirror
            # could be a reachable area (e.g. spawn 1's own island when spawn 2 is cut off) and
            # would be destroyed. Such one-sided cuts stay unreachable and check 14 reports them.
            bad = {(x, y) for x, y in unr if (W - 1 - x, y) in unr}
        else:
            bad = unr
        stair_set = _stair_cell_set(stairs)
        plans = []
        seen = set()
        for cell in sorted(bad):
            if cell in seen:
                continue
            h = grid[cell[1]][cell[0]]
            comp = []
            seen.add(cell)
            q = deque([cell])
            while q:
                c = q.popleft()
                comp.append(c)
                for dx, dy in DIRS4:
                    n = (c[0] + dx, c[1] + dy)
                    if n in bad and n not in seen and grid[n[1]][n[0]] == h:
                        seen.add(n)
                        q.append(n)
            if any(c in stair_set for c in comp):
                continue
            compset = set(comp)
            counts = {}
            for x, y in comp:
                for dx, dy in DIRS4:
                    n = (x + dx, y + dy)
                    if n in compset or not (0 <= n[0] < W and 0 <= n[1] < H):
                        continue
                    v = grid[n[1]][n[0]]
                    if v >= 0 and v != h:
                        counts[v] = counts.get(v, 0) + 1
            target = C.WATER if not counts else max(sorted(counts), key=lambda v: (counts[v], -v))
            plans.append((comp, target))
        changed = 0
        for comp, target in plans:      # all targets were computed from the same snapshot
            for x, y in comp:
                if grid[y][x] != target:
                    grid[y][x] = target
                    changed += 1
        total += changed
        if changed == 0:
            break
    return total


# ---------------------------------------------------------------- validation
def check_terrain(grid, stairs, spawns):
    """Terrain rules of validate.py checks 01-15, on in-memory data. Returns a list of messages,
    [] when everything passes. Warnings (validate WARN: checks 04, 05, 12, 15) are prefixed
    with "(warn)"; the other messages are validate FAILs. Messages start with "check NN"."""
    if not grid or not grid[0] or any(len(r) != len(grid[0]) for r in grid):
        return ["check 01: heightmap is empty or its rows differ in length"]
    H, W = len(grid), len(grid[0])
    if any(v not in C.HEIGHT_TO_CHAR for row in grid for v in row):
        return ["check 01: heights must be -1, 0, 1 or 2"]
    msgs = check_grid(grid, border=1)

    # 05 mirror (warn)
    mism = [(x, y) for y in range(H) for x in range(W) if x < W - 1 - x and grid[y][x] != grid[y][W - 1 - x]]
    if mism:
        msgs.append(f"check 05 (warn): {len(mism)} mirrored pair(s) differ: {_fmt(mism)}")

    # 06-09 stairs
    good = []
    for i, s in enumerate(stairs):
        if not isinstance(s, dict) or not _isint(s.get("x")) or not _isint(s.get("y")):
            msgs.append(f"check 06: stairs[{i}] is malformed: {s!r}")
            continue
        good.append(s)
        err = C.stair_error(grid, s)
        if err:
            msgs.append(f"check 06: stair at ({s['x']},{s['y']}) side {s.get('side')} to {s.get('to')}: {err}")
    seen = {}
    for s in good:
        c = C.stair_cells(s)
        for key in ("top", "bottom"):
            seen.setdefault(c[key], []).append((s["x"], s["y"]))
    for cell_, owners in seen.items():
        if len(owners) > 1:
            msgs.append(f"check 07: cell {cell_} used by stairs at {owners}")
    walk_s = C.walkable_grid(grid, good)
    for s in good:
        c = C.stair_cells(s)
        (tx, ty), (bx, by) = c["top"], c["bottom"]
        if not (0 <= bx < W and 0 <= by < H):
            msgs.append(f"check 08: stair at ({s['x']},{s['y']}) bottom is off the map")
            continue
        h = grid[by][bx]
        ok = False
        for dx, dy in DIRS4:
            nx, ny = bx + dx, by + dy
            if (nx, ny) == (tx, ty):
                continue
            if 0 <= nx < W and 0 <= ny < H and walk_s[ny][nx] and grid[ny][nx] == h:
                ok = True
                break
        if not ok:
            msgs.append(f"check 08: stair at ({s['x']},{s['y']}) has no walkable height-{h} cell beside its bottom")
    present = sorted({v for row in grid for v in row if v >= 1})
    served = {s.get("to") for s in good}
    missing = [L for L in present if L not in served]
    if missing:
        msgs.append(f"check 09: no stair leads to level(s) {missing}")

    # 10-12 spawns
    sp_raw = list(spawns)
    players = [s.get("player") for s in sp_raw if isinstance(s, dict)]
    if len(sp_raw) not in C.PLAYER_COUNTS:
        msgs.append(f"check 10: expected {' or '.join(map(str, C.PLAYER_COUNTS))} spawns, found {len(sp_raw)}")
    if len(players) != len(sp_raw) or not all(_isint(p) for p in players) \
            or sorted(players) != list(range(1, len(sp_raw) + 1)):
        msgs.append(f"check 10: spawns must be players 1..{len(sp_raw)} exactly once, found {players}")
    spawn_of = {}
    for s in sp_raw:
        if not isinstance(s, dict) or not _isint(s.get("x")) or not _isint(s.get("y")):
            msgs.append(f"check 10: malformed spawn {s!r}")
            continue
        x, y = s["x"], s["y"]
        if not (0 <= x < W and 0 <= y < H):
            msgs.append(f"check 10: spawn {s.get('player')} at ({x},{y}) is outside the map")
            continue
        if grid[y][x] != 0:
            msgs.append(f"check 10: spawn {s.get('player')} at ({x},{y}) is on height {grid[y][x]}, must be 0")
        if _isint(s.get("player")) and 1 <= s["player"] <= len(sp_raw):
            spawn_of[s["player"]] = (x, y)
    land = C.walkable_grid(grid, [])
    stair_all = _stair_cell_set(good)
    for p in range(1, max(2, len(sp_raw)) + 1):    # validate.py stops at the first missing spawn
        if p not in spawn_of:
            msgs.append(f"check 11: spawn {p} missing or invalid (see check 10)")
            break
        sx, sy = spawn_of[p]
        outside, unwalk, on_stair = 0, [], []
        for dy in range(-4, 5):
            for dx in range(-4, 5):
                x, y = sx + dx, sy + dy
                if not (0 <= x < W and 0 <= y < H):
                    outside += 1
                    continue
                if not land[y][x]:
                    unwalk.append((x, y))
                if (x, y) in stair_all:
                    on_stair.append((x, y))
        if outside:
            msgs.append(f"check 11: spawn {p} 9x9 square leaves the map ({outside} cells)")
        if unwalk:
            msgs.append(f"check 11: spawn {p} 9x9 square has unwalkable cells: {_fmt(unwalk)}")
        if on_stair:
            msgs.append(f"check 11: spawn {p} 9x9 square contains stair cells: {_fmt(on_stair)}")
    placed = set(spawn_of.values())
    for p, (x1, y1) in sorted(spawn_of.items()):
        exp = (W - 1 - x1, y1)
        if exp not in placed:
            msgs.append(f"check 12 (warn): no spawn at {exp}, the mirror of spawn {p}")

    # 13-15 reachability
    # 13-15 follow validate.py: a missing spawn 1 fails all three; a missing spawn 2 fails 14 and 15
    if 1 not in spawn_of:
        for num in (13, 14, 15):
            msgs.append(f"check {num}: spawn 1 missing or invalid (see check 10)")
        return msgs
    sp1 = spawn_of[1]
    dist, parent = _bfs(grid, good, sp1)
    if sp1 not in dist:
        msgs.append(f"check 13: spawn 1 {sp1} is not walkable")
        msgs.append(f"check 14: spawn 2 reachability not checked, spawn 1 is not walkable")
        return msgs
    unreach = [(x, y) for y in range(H) for x in range(W) if walk_s[y][x] and (x, y) not in dist]
    if unreach:
        msgs.append(f"check 13: {len(unreach)} walkable cell(s) unreachable from spawn 1: {_fmt(unreach)}")
    others = [p for p in sorted(spawn_of) if p != 1]
    if not others:
        msgs.append("check 14: spawn 2 missing or invalid (see check 10)")
        msgs.append("check 15: spawn 2 missing or invalid (see check 10)")
        return msgs
    for p in others:
        sp2 = spawn_of[p]
        if sp2 not in dist:
            msgs.append(f"check 14: spawn {p} {sp2} unreachable from spawn 1")
            continue                        # validate.py skips check 15 here (INFO)
        path, c = [], sp2
        while c != sp1:
            path.append(c)
            c = parent[c]
        base = set()
        for sp in (sp1, sp2):
            for dy in range(-4, 5):
                for dx in range(-4, 5):
                    base.add((sp[0] + dx, sp[1] + dy))
        blocked = [c for c in path if c not in base]
        dist2, _ = _bfs(grid, good, sp1, blocked)
        if sp2 not in dist2:
            msgs.append(f"check 15 (warn): blocking the shortest-path cells outside the base squares cuts spawn {p} off")
    return msgs


# ---------------------------------------------------------------- output
def ascii_preview(grid, stairs=(), spawns=(), max_cols=125):
    """Text picture of the map: ~ water, 0-3 heights, '<' '>' stair cells, A/B/C/D spawns.
    Wide maps are sampled in blocks of k x k cells (k = ceil(width / max_cols)); a block shows an
    overlay (stair/spawn) if it has one, otherwise its most common height."""
    H, W = len(grid), len(grid[0])
    k = max(1, -(-W // max(1, max_cols)))
    over = {}
    for s in stairs:
        c = C.stair_cells(s)
        mark = "<" if s["side"] == "left" else ">"
        over[c["top"]] = mark
        over[c["bottom"]] = mark
    for sp in spawns:
        over[(sp["x"], sp["y"])] = "ABCDEFGH"[(sp["player"] - 1) % 8]
    lines = []
    for y0 in range(0, H, k):
        row = []
        for x0 in range(0, W, k):
            picked, counts = None, {}
            for y in range(y0, min(H, y0 + k)):
                for x in range(x0, min(W, x0 + k)):
                    if (x, y) in over:
                        picked = over[(x, y)]
                    counts[grid[y][x]] = counts.get(grid[y][x], 0) + 1
            if picked is None:
                picked = C.HEIGHT_TO_CHAR[max(counts, key=lambda v: (counts[v], v))]
            row.append(picked)
        lines.append("".join(row))
    return "\n".join(lines)


def save(data_dir, grid, stairs, spawns):
    """Writes heightmap.txt, stairs.json and spawns.json into data_dir (created if missing)."""
    C.save_heightmap(data_dir, grid)
    C.save_list(data_dir, "stairs.json", list(stairs))
    C.save_list(data_dir, "spawns.json", list(spawns))
