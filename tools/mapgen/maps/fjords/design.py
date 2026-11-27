#!/usr/bin/env python3
"""Level design for the "fjords" map (250x250, 1v1, exact left-right mirror symmetry).

Run from the project root:
    python3 tools/mapgen/maps/fjords/design.py

Writes heightmap.txt, stairs.json and spawns.json next to this file. Deterministic (fixed seeds).

Construction: every mask is built on the full width and then symmetrised with sym() (the left half,
columns 0..124, is copied onto the right half). Stairs are chosen on the left half and mirrored with
T.mirror_stair. Then the repair loop of terrain_tools_demo.py runs until nothing changes.
"""
import math
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MAPGEN = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, MAPGEN)
import common as C  # noqa: E402
import terrain_tools as T  # noqa: E402

W = H = 250
LEFT_MAX = 124            # columns 0..124 are authoritative
XMAX = 118                # highland stairs: upper cell at x <= XMAX, mirrored to the right
S2 = math.sqrt(2.0)
INF = 1e9
SPAWN_L = (34, 175)
SPAWN_R = (W - 1 - 34, 175)
ZONE_HALF = 13            # ~27x27 open flat base around each spawn
PROJECT_ROOT = os.path.dirname(os.path.dirname(MAPGEN))
VALIDATE = os.path.join(MAPGEN, "validate.py")

# Left-half fjords. x0: mouth x at y=0; ang: lean from vertical (degrees, dx/dy = tan(ang));
# yh: last water row (head); A/p/ph: lateral wander (amplitude, wavelength, phase);
# wm/wh: mouth and head width; cove: radius of the round cove at the head;
# arm: optional side arm (fraction along the fjord, length, direction -1 west / +1 east).
FJORDS = [
    dict(x0=30, ang=10, yh=58, A=9.0, p=34.0, ph=0.7, wm=11.0, wh=5.0, cove=6, seed=61, arm=(0.45, 16, -1)),
    dict(x0=70, ang=8, yh=40, A=7.0, p=28.0, ph=2.4, wm=8.0, wh=4.0, cove=5, seed=62, arm=None),
    dict(x0=100, ang=-14, yh=86, A=10.0, p=38.0, ph=3.9, wm=10.0, wh=5.0, cove=7, seed=63, arm=(0.6, 14, 1)),
    dict(x0=124, ang=0, yh=60, A=6.0, p=30.0, ph=1.0, wm=10.0, wh=5.0, cove=8, seed=64, arm=None),
]


def log(msg=""):
    print(msg, flush=True)


# ---------------------------------------------------------------- mask helpers
def blank(v=False):
    return [[v] * W for _ in range(H)]


def union(*masks):
    return [[any(m[y][x] for m in masks) for x in range(W)] for y in range(H)]


def minus(a, b):
    return [[a[y][x] and not b[y][x] for x in range(W)] for y in range(H)]


def inter(a, b):
    return [[a[y][x] and b[y][x] for x in range(W)] for y in range(H)]


def sym(mask):
    """Left half (x <= LEFT_MAX) kept, right half replaced by its mirror."""
    return [[mask[y][x] if x <= LEFT_MAX else mask[y][W - 1 - x] for x in range(W)] for y in range(H)]


def left_only(mask):
    return [[mask[y][x] and x <= LEFT_MAX for x in range(W)] for y in range(H)]


def blob(cx, cy, rx, ry, seed, wobble=0.2):
    return T.blob_mask(W, H, cx, cy, rx, ry, seed=seed, wobble=wobble)


def disc(mask, cx, cy, r):
    """Adds a filled disc (in place)."""
    for y in range(max(0, int(cy - r - 1)), min(H, int(cy + r + 2))):
        for x in range(max(0, int(cx - r - 1)), min(W, int(cx + r + 2))):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                mask[y][x] = True
    return mask


def keep_big(mask, min_size):
    """Drops 4-connected components of mask with fewer than min_size cells."""
    seen = set()
    out = blank()
    for y in range(H):
        for x in range(W):
            if not mask[y][x] or (x, y) in seen:
                continue
            comp, stack = [], [(x, y)]
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                comp.append((cx, cy))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < W and 0 <= ny < H and mask[ny][nx] and (nx, ny) not in seen:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            if len(comp) >= min_size:
                for cx, cy in comp:
                    out[cy][cx] = True
    return out


def components(mask):
    seen = set()
    comps = []
    for y in range(H):
        for x in range(W):
            if not mask[y][x] or (x, y) in seen:
                continue
            comp, stack = [], [(x, y)]
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                comp.append((cx, cy))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < W and 0 <= ny < H and mask[ny][nx] and (nx, ny) not in seen:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            comps.append(comp)
    return comps


def dist_to(mask):
    """Chamfer distance (8-neighbour BFS weights, diagonal 1.41) from each cell to the nearest True."""
    d = [[0.0 if mask[y][x] else INF for x in range(W)] for y in range(H)]
    for y in range(H):
        for x in range(W):
            if d[y][x] == 0.0:
                continue
            best = d[y][x]
            if x > 0:
                best = min(best, d[y][x - 1] + 1)
            if y > 0:
                best = min(best, d[y - 1][x] + 1)
                if x > 0:
                    best = min(best, d[y - 1][x - 1] + S2)
                if x < W - 1:
                    best = min(best, d[y - 1][x + 1] + S2)
            d[y][x] = best
    for y in range(H - 1, -1, -1):
        for x in range(W - 1, -1, -1):
            best = d[y][x]
            if x < W - 1:
                best = min(best, d[y][x + 1] + 1)
            if y < H - 1:
                best = min(best, d[y + 1][x] + 1)
                if x < W - 1:
                    best = min(best, d[y + 1][x + 1] + S2)
                if x > 0:
                    best = min(best, d[y + 1][x - 1] + S2)
            d[y][x] = best
    return d


def row_noise(cell, seed, octaves=2):
    return T.value_noise(W, 1, cell=cell, seed=seed, octaves=octaves)[0]


def col_noise(cell, seed, octaves=2):
    return [r[0] for r in T.value_noise(1, H, cell=cell, seed=seed, octaves=octaves)]


# ---------------------------------------------------------------- coast and highland
def coast_mask():
    """Irregular island: radius threshold with angular harmonics and two noise layers, capped so the
    land stays 4+ cells from the map edge."""
    nc = T.value_noise(W, H, cell=40, seed=11, octaves=3)
    nf = T.value_noise(W, H, cell=12, seed=12, octaves=2)
    m = blank()
    for y in range(4, H - 4):
        for x in range(4, LEFT_MAX + 1):
            dx, dy = (x - 124.5) / 110.0, (y - 124.0) / 110.0
            r = math.hypot(dx, dy)
            ang = math.atan2(dy, dx)
            thr = (1.0 + 0.06 * math.cos(3 * ang + 1.0) + 0.04 * math.cos(5 * ang + 2.0)
                   + 0.08 * (nc[y][x] - 0.5) * 2 + 0.03 * (nf[y][x] - 0.5) * 2)
            m[y][x] = r < min(thr, 1.08)
    return sym(keep_big(sym(m), 300))


def highland_mask(land):
    """North highland: land above a scalloped south edge Ys(x) (amplitude ~ +-14 cells)."""
    r1 = row_noise(9, 21)
    r2 = row_noise(31, 22)
    ys = [117.0 + 11.0 * (r1[x] - 0.5) * 2 + 5.0 * (r2[x] - 0.5) * 2 for x in range(W)]
    m = blank()
    for y in range(H):
        for x in range(W):
            m[y][x] = land[y][x] and y < ys[x]
    return m


# ---------------------------------------------------------------- fjords
def centre_x(f, y):
    wander = col_noise(16, f["seed"] + 100)[y]
    return f["x0"] + math.tan(math.radians(f["ang"])) * y \
        + f["A"] * math.sin(2 * math.pi * y / f["p"] + f["ph"]) + 3.0 * (wander - 0.5) * 2


def head_geom(f):
    """(x, y) of the cove centre: the fjord's last row."""
    return int(round(centre_x(f, f["yh"]))), f["yh"]


def fjord_mask(f, fn, nw):
    """Water of one fjord: |x - centre(y)| < width(y)/2 + noise. Width tapers with a cosine from the
    mouth (y=0) to the head and is modulated by 1D noise."""
    m = blank()
    for y in range(0, f["yh"] + 1):
        t = y / f["yh"]
        w = f["wh"] + (f["wm"] - f["wh"]) * 0.5 * (1 + math.cos(math.pi * t))
        w *= 1 + 0.25 * (nw[y] - 0.5) * 2
        cx = centre_x(f, y)
        for x in range(W):
            if abs(x - cx) < w / 2 + 1.5 * (fn[y][x] - 0.5) * 2:
                m[y][x] = True
    return m


def arm_mask(f):
    """Optional side arm: a chain of discs leaving the fjord at fraction t, bending down slightly."""
    m = blank()
    if f["arm"] is None:
        return m
    t, length, d = f["arm"]
    ya = int(t * f["yh"])
    cx = centre_x(f, ya)
    for k in range(length + 1):
        disc(m, cx + d * k, ya + 0.35 * k, 2.5 - 0.6 * k / length)
    return m


def cove_mask(f, hx, hy):
    """Round cove at the head (water) and a small irregular beach (level 0) on its south shore."""
    r = f["cove"]
    cove = blob(hx, hy + 2, r, r, f["seed"] + 300, 0.12)
    cy = hy + 2 + r - 1
    beach = union(blob(hx - 2, cy, 5, 4, f["seed"] + 301, 0.2),
                  blob(hx + 3, cy + 1, 4, 4, f["seed"] + 302, 0.2),
                  blob(hx, cy + 2, 3.5, 3, f["seed"] + 303, 0.2))
    return cove, beach


# ---------------------------------------------------------------- stairs and repair
def touch(a, b):
    cb = set(C.stair_cells(b).values())
    for (x, y) in C.stair_cells(a).values():
        if (x, y) in cb:
            return True
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (x + dx, y + dy) in cb:
                return True
    return False


def key(s):
    return (s["x"], s["y"], s["side"], s["to"])


def from_key(k):
    return {"x": k[0], "y": k[1], "side": k[2], "to": k[3]}


def try_add_pair(stairs, s):
    mir = T.mirror_stair(s, W)
    pair = [s] if key(s) == key(mir) else [s, mir]
    if any(touch(p, q) for p in pair for q in stairs):
        return False
    if len(pair) == 2 and touch(s, mir):
        return False
    stairs.extend(pair)
    return True


def add_stairs(grid, stairs, level, comp, cap, spacing, target=None, xmax=XMAX):
    """Greedy stairs for one plateau component on the left half. Spreads picks (min `spacing` between
    upper cells), or picks nearest to `target` when given."""
    cands = [s for s in T.stair_candidates(grid, level, stairs)
             if s["x"] <= xmax and C.stair_cells(s)["upper"] in comp]
    if not cands:
        return 0
    if target is not None:
        cands.sort(key=lambda s: ((C.stair_cells(s)["upper"][0] - target[0]) ** 2
                                  + (C.stair_cells(s)["upper"][1] - target[1]) ** 2, s["x"], s["y"]))
    else:
        cands.sort(key=lambda s: (C.stair_cells(s)["upper"][0], -C.stair_cells(s)["upper"][1]))
    added, ups = 0, []
    for s in cands:
        if added >= cap:
            break
        up = C.stair_cells(s)["upper"]
        if any((up[0] - u[0]) ** 2 + (up[1] - u[1]) ** 2 < spacing ** 2 for u in ups):
            continue
        if try_add_pair(stairs, s):
            ups.append(up)
            added += 1
    return added


def repair(grid, stairs, spawns):
    """terrain_tools_demo.py repair loop: enforce -> drop invalid stairs (and mirrors) -> remove
    unreachable -> re-clear spawn squares; repeat until a round changes nothing."""
    sp1 = (spawns[0]["x"], spawns[0]["y"])
    for rnd in range(40):
        T.enforce_rules(grid, border=2, symmetric=True)
        reach = T.reachable(grid, stairs, sp1)
        broken = set()
        for s in stairs:
            c = C.stair_cells(s)
            if C.stair_error(grid, s) is not None or not {c["bottom"], c["upper"]} <= reach:
                broken.add(key(s))
        bad = broken | {key(T.mirror_stair(from_key(k), W)) for k in broken}
        stairs[:] = [s for s in stairs if key(s) not in bad]
        n = T.remove_unreachable(grid, stairs, sp1, symmetric=True)
        before = [row[:] for row in grid]
        for sp in spawns:
            T.clear_square(grid, sp["x"], sp["y"], 6, 0)
        cleared = sum(1 for y in range(H) for x in range(W) if before[y][x] != grid[y][x])
        if n or broken or cleared:
            log(f"  repair round {rnd}: dropped {len(broken)} stair(s), remove_unreachable changed "
                f"{n} cell(s), spawn squares changed {cleared}")
            continue
        return rnd
    raise RuntimeError("repair loop did not settle in 40 rounds")


def comps_without_stairs(grid, stairs, level):
    out = []
    for comp in T.plateau_components(grid, level):
        if not any(s["to"] == level and C.stair_cells(s)["upper"] in comp for s in stairs):
            out.append(comp)
    return out


# ---------------------------------------------------------------- build
def build():
    coast = coast_mask()
    # headlands at the fjord mouths (different lengths), then the coast and highland include them
    head_extra = blank()
    for i, f in enumerate(FJORDS[:3]):
        hx = f["x0"] + 13
        head_extra = union(head_extra, blob(hx, 17, 6 + 2 * (i % 2), 5, 500 + i, 0.2))
    head_extra = left_only(head_extra)
    coast = sym(union(coast, sym(head_extra)))
    highland_raw = inter(coast, highland_mask(coast))
    grid = T.new_grid(W, H)
    T.paint(grid, coast, 0)
    T.paint(grid, sym(highland_raw), 1, only_where={0})
    log("  land + highland (with headlands) painted")

    spawn_zone = blank()
    for (sx, sy) in (SPAWN_L, SPAWN_R):
        for y in range(sy - ZONE_HALF, sy + ZONE_HALF + 1):
            for x in range(sx - ZONE_HALF, sx + ZONE_HALF + 1):
                if 0 <= x < W and 0 <= y < H:
                    spawn_zone[y][x] = True
    zone_l = left_only(spawn_zone)

    # ---- bays on the west coast (left half of the coast, carved before fjords)
    bays = blank()
    for yb, r in ((98, 7), (148, 8)):
        xl = min(x for x in range(W) if coast[yb][x])
        bays = union(bays, blob(xl + 1, yb, r, 5, 600 + yb, 0.2))
    bays = minus(left_only(bays), zone_l)
    T.paint(grid, sym(bays), -1, only_where={0, 1, 2})

    # ---- lowland features (lowland only, outside the spawn zones)
    lakes = blank()
    for (cx, cy, rx, ry, sd) in ((62, 150, 9, 5, 71), (76, 156, 6, 4, 72),
                                 (84, 188, 7, 4, 73), (94, 193, 5, 3, 74),
                                 (40, 148, 7, 4, 75), (32, 143, 5, 3, 76),
                                 (100, 226, 6, 3, 77), (108, 229, 5, 3, 78)):
        lakes = union(lakes, blob(cx, cy, rx, ry, sd, 0.2))
    lakes = minus(left_only(lakes), zone_l)
    bays_s = blank()
    for bx in (52, 100):
        yl = max(y for y in range(H) if coast[y][bx])
        bays_s = union(bays_s, blob(bx, yl - 1, 10, 5, 80 + bx, 0.2))
    bays_s = minus(left_only(bays_s), zone_l)
    # south-coast inlet: a winding sea arm, 30 long, tapering
    inlet = blank()
    xa = 72
    yl = max(y for y in range(H) if coast[y][xa])
    for k in range(31):
        yy = yl - k
        cx = xa + 5 * math.sin(k / 8.0)
        disc(inlet, cx, yy, 3.0 - 1.5 * k / 30)
    inlet = minus(left_only(inlet), zone_l)
    hill_parts = [
        [blob(72, 172, 6, 4, 91), blob(78, 176, 5, 3, 92)],
        [blob(96, 176, 5, 4, 93), blob(101, 180, 4, 3, 94)],
        [blob(116, 184, 5, 4, 95), blob(121, 188, 4, 3, 96)],
        [blob(104, 152, 8, 6, 97)],
        [blob(58, 200, 10, 6, 98)],
        [blob(118, 212, 7, 5, 99)],
    ]
    hills = blank()
    for parts in hill_parts:
        hills = union(hills, *parts)
    hills = minus(left_only(hills), zone_l)
    T.paint(grid, sym(lakes), -1, only_where={0})
    T.paint(grid, sym(bays_s), -1, only_where={0})
    T.paint(grid, sym(inlet), -1, only_where={0})
    T.paint(grid, sym(hills), 1, only_where={0})
    # centre-line south ridge (level 1) with a level-2 cap
    ridge = left_only(blob(124, 200, 9, 5, 97))
    cap = left_only(blob(124, 200, 4, 3, 98))
    T.paint(grid, sym(ridge), 1, only_where={0})
    T.paint(grid, sym(cap), 2, only_where={0, 1})
    log("  lakes, inlets, bays, lowland hills and centre ridge painted")

    # ---- fjords (water), side arms, coves and beaches
    fn = T.value_noise(W, H, cell=7, seed=41, octaves=1)
    nw_all = [col_noise(14, f["seed"] + 200) for f in FJORDS]
    fj = blank()
    coves = blank()
    beaches = blank()
    for i, f in enumerate(FJORDS):
        fj = union(fj, fjord_mask(f, fn, nw_all[i]), arm_mask(f))
        hx, hy = head_geom(f)
        cove, beach = cove_mask(f, hx, hy)
        coves = union(coves, cove)
        beaches = union(beaches, beach)
    fj = sym(fj)
    coves = sym(coves)
    beaches = sym(beaches)
    T.paint(grid, fj, -1)
    T.paint(grid, coves, -1)
    T.paint(grid, beaches, 0, only_where={1, 2})
    log("  fjords, side arms, coves and beaches painted")

    # ---- level 2 ridges: distance from the level-1 edge, horizontally stretched noise
    # noise[y][int(x * 0.5)]: features are twice as wide in x, so ridges run east-west
    hl = [[grid[y][x] >= 1 for x in range(W)] for y in range(H)]
    dist = dist_to([[not v for v in row] for row in hl])
    nd = T.value_noise(W, H, cell=20, seed=51, octaves=2)
    base = T.value_noise(W // 2 + 2, H, cell=10, seed=52, octaves=2)
    ns = [[base[y][int(x * 0.5)] for x in range(W)] for y in range(H)]
    l2 = None
    for thr in (0.70, 0.66, 0.62, 0.58, 0.54, 0.50):
        cand = blank()
        for y in range(H):
            for x in range(LEFT_MAX + 1):
                if hl[y][x] and dist[y][x] > 5.0 + (nd[y][x] - 0.5) * 5 and ns[y][x] > thr:
                    cand[y][x] = True
        cand = keep_big(sym(cand), 40)
        n_left = sum(1 for comp in components(cand) if min(x for x, _ in comp) <= LEFT_MAX)
        l2 = cand
        log(f"  level-2 threshold {thr:.2f}: {n_left} ridge(s) on the left half")
        if 8 <= n_left <= 14:
            break
    T.paint(grid, l2, 2, only_where={1})
    log("  level-2 ridges painted")

    T.enforce_rules(grid, border=2, symmetric=True)
    for sp in (SPAWN_L, SPAWN_R):
        T.clear_square(grid, sp[0], sp[1], 6, 0)
    return grid


# ---------------------------------------------------------------- stairs
def find_stairs(grid):
    """Cove beaches first (one stair pair each, nearest the beach), then the highland south edge
    (spread out), lowland hills and ridges (one each), level-2 caps (two each)."""
    stairs = []
    for f in FJORDS:
        hx, hy = head_geom(f)
        cy = hy + 2 + f["cove"] - 1
        beach_cells = set((x, y) for y in range(cy - 4, cy + 6) for x in range(hx - 8, hx + 9)
                          if 0 <= y < H and 0 <= x < W and grid[y][x] == 0)
        near = set((x, y) for y in range(hy - 4, hy + 20) for x in range(hx - 14, hx + 15)
                   if 0 <= y < H and 0 <= x < W and grid[y][x] >= 1)
        n = add_stairs(grid, stairs, 1, near, 1, 0, target=(hx + 2, cy), xmax=LEFT_MAX)
        if n == 0:                       # no legal stair: the beach becomes highland again
            for x, y in beach_cells:
                grid[y][x] = 1
        log(f"  cove at ({hx},{hy}), beach {len(beach_cells)} cells: {n} stair pair(s)")
    for comp in T.plateau_components(grid, 1):
        if not any(x <= LEFT_MAX for x, _ in comp):
            continue
        big = len(comp) > 600
        if big:
            add_stairs(grid, stairs, 1, comp, 9, 11)
        else:
            c = min(comp, key=lambda p: (p[0] - 124.5) ** 2 + (p[1] - 124.5) ** 2)
            add_stairs(grid, stairs, 1, comp, 1, 0, target=c, xmax=LEFT_MAX)
    for comp in T.plateau_components(grid, 2):
        if not any(x <= LEFT_MAX for x, _ in comp):
            continue
        # big level-2 areas need many ways up, spread along their south edge
        cap = 2 if len(comp) < 400 else min(8, 2 + len(comp) // 500)
        add_stairs(grid, stairs, 2, comp, cap, 12, xmax=LEFT_MAX)
    return stairs


def ensure_stairs(grid, stairs):
    """Every plateau component gets stairs; one that cannot is flattened one level down."""
    for level in (1, 2):
        for comp in comps_without_stairs(grid, stairs, level):
            c = min(comp, key=lambda p: (p[0] - 124.5) ** 2 + (p[1] - 124.5) ** 2)
            n = add_stairs(grid, stairs, level, comp, 1, 0, target=c, xmax=LEFT_MAX)
            if n == 0:
                for x, y in comp:
                    if grid[y][x] == level:
                        grid[y][x] = level - 1
                log(f"  level {level} component of {len(comp)} cells had no legal stair: flattened")


def stats(grid, stairs, spawns):
    cnt = {v: 0 for v in (-1, 0, 1, 2)}
    for row in grid:
        for v in row:
            cnt[v] += 1
    total = W * H
    land = total - cnt[-1]
    log(f"  cells: water {cnt[-1]}, h0 {cnt[0]}, h1 {cnt[1]}, h2 {cnt[2]}; land {100 * land / total:.1f}%")
    for level in (1, 2):
        comps = T.plateau_components(grid, level)
        parts = []
        for comp in comps:
            k = sum(1 for s in stairs if s["to"] == level and C.stair_cells(s)["upper"] in comp)
            parts.append(f"{len(comp)}c/{k}s")
        log(f"  plateau >= {level}: {len(comps)} component(s): " + ", ".join(parts))
    log(f"  stairs: {len(stairs)} total ({sum(1 for s in stairs if s['x'] <= XMAX)} with upper x<=118)")
    sp1 = (spawns[0]["x"], spawns[0]["y"])
    sp2 = (spawns[1]["x"], spawns[1]["y"])
    dist, _ = T._bfs(grid, stairs, sp1)
    log(f"  shortest spawn-to-spawn path: {dist.get(sp2, 'UNREACHABLE')} steps")


def main():
    grid = build()
    spawns = [{"player": 1, "x": SPAWN_L[0], "y": SPAWN_L[1]},
              {"player": 2, "x": SPAWN_R[0], "y": SPAWN_R[1]}]
    stairs = find_stairs(grid)
    for it in range(4):
        rnd = repair(grid, stairs, spawns)
        log(f"  stabilised after {rnd} repair round(s) (pass {it})")
        if not comps_without_stairs(grid, stairs, 1) and not comps_without_stairs(grid, stairs, 2):
            break
        ensure_stairs(grid, stairs)
    msgs = T.check_terrain(grid, stairs, spawns)
    stats(grid, stairs, spawns)
    for m in msgs:
        log("  check_terrain: " + m[:160])
    assert not msgs, "check_terrain reports problems"
    T.save(HERE, grid, stairs, spawns)
    log(f"  wrote {HERE}/heightmap.txt, stairs.json, spawns.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
