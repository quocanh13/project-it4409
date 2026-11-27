#!/usr/bin/env python3
"""Level design for the "canyon" map (250x250, 1v1, exact left-right mirror symmetry).

Run from the project root:
    python3 tools/mapgen/maps/canyon/design.py

Writes heightmap.txt, stairs.json and spawns.json next to this file. Deterministic (fixed seeds).

Construction (mesa country): a thin coastal fringe, a level-1 tableland, canyon floors (level 0)
carved into it as a distance field of discs along winding centrelines, level-2 mesas from a
distance field over the tableland, and two tower buttes. Only the left half (x <= 124) is
authored; T.mirror_lr copies it to the right, so the result is an exact mirror.
"""
import math
import os
import sys
import time
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
MAPGEN = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, MAPGEN)
import common as C  # noqa: E402
import terrain_tools as T  # noqa: E402

W = H = 250
LEFT_MAX = 124            # columns 0..124 are authored, mirrored to 125..249
XMAX = 118                # stairs are picked with the upper cell at x <= XMAX, then mirrored
INF = 1e9
S2 = math.sqrt(2.0)
T0 = time.time()
DIRS8 = [(1, 0), (-1, 0), (0, 1), (0, -1)]


def log(msg=""):
    print(msg, flush=True)


# ---------------------------------------------------------------- mask helpers
def blank(v=False):
    return [[v] * W for _ in range(H)]


def NOT(a):
    return [[not a[y][x] for x in range(W)] for y in range(H)]


def AND(*ms):
    return [[all(m[y][x] for m in ms) for x in range(W)] for y in range(H)]


def OR(*ms):
    return [[any(m[y][x] for m in ms) for x in range(W)] for y in range(H)]


def norm01(a):
    lo = min(min(r) for r in a)
    hi = max(max(r) for r in a)
    return [[(v - lo) / (hi - lo) for v in r] for r in a]


def opening(mask, k=2):
    """Morphological opening with distance fields: keep cells >= k from the outside, grow back by k
    (inside the original mask). Removes necks and tails narrower than about 2k+1 cells."""
    d_out = dist_to(NOT(mask))
    core = [[mask[y][x] and d_out[y][x] >= k for x in range(W)] for y in range(H)]
    d_core = dist_to(core)
    return [[mask[y][x] and d_core[y][x] <= k for x in range(W)] for y in range(H)]


def fill_small_holes(mask, max_size=60):
    """Fills 4-connected False regions of size <= max_size that are enclosed by True cells
    (no map-border contact). Enclosed pockets are unreachable and make the repair loop cycle."""
    seen = set()
    out = [row[:] for row in mask]
    for y in range(H):
        for x in range(W):
            if mask[y][x] or (x, y) in seen:
                continue
            comp, stack, border = [], [(x, y)], False
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                comp.append((cx, cy))
                if cx in (0, W - 1) or cy in (0, H - 1):
                    border = True
                for dx, dy in DIRS8:
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < W and 0 <= ny < H and not mask[ny][nx] and (nx, ny) not in seen:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            if not border and len(comp) <= max_size:
                for cx, cy in comp:
                    out[cy][cx] = True
    return out


def count(mask):
    return sum(sum(1 for v in row if v) for row in mask)


def blob(cx, cy, rx, ry, seed, wobble=0.2):
    return T.blob_mask(W, H, cx, cy, rx, ry, seed=seed, wobble=wobble)


def dist_to(mask):
    """Chamfer distance (8-neighbours, diagonal 1.41) from each cell to the nearest True cell."""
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
                for dx, dy in DIRS8:
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < W and 0 <= ny < H and mask[ny][nx] and (nx, ny) not in seen:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            if len(comp) >= min_size:
                for cx, cy in comp:
                    out[cy][cx] = True
    return out


def smoothstep(a, b, v):
    t = min(1.0, max(0.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def tri(u):
    """Triangle wave in [-1, 1] with period 1."""
    return 2 * abs(2 * (u - math.floor(u)) - 1) - 1


# ---------------------------------------------------------------- canyons
FIELD = None      # min over canyon discs of (distance - radius); negative inside a canyon


def catmull(pts, per=80):
    """Catmull-Rom spline through control points (list of (x, y) floats)."""
    P = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(per):
            t = k / per
            t2, t3 = t * t, t * t * t
            comp = []
            for c in (0, 1):
                comp.append(0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t
                                   + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2
                                   + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3))
            out.append((comp[0], comp[1]))
    out.append(tuple(pts[-1]))
    return out


def stamp(px, py, r):
    x0, x1 = max(0, int(px - r - 3)), min(W - 1, int(px + r + 3))
    y0, y1 = max(0, int(py - r - 3)), min(H - 1, int(py + r + 3))
    for y in range(y0, y1 + 1):
        row = FIELD[y]
        dy2 = (y - py) ** 2
        for x in range(x0, x1 + 1):
            d = math.sqrt((x - px) ** 2 + dy2) - r
            if d < row[x]:
                row[x] = d


def carve(pts, seed, half_base, dead_end=False):
    """Stamps one canyon: a spline centreline, wiggled by 2 sines + 1D noise + a zigzag term,
    with a radius = half_base + sine + noise (notches), widening into a round box end if dead_end."""
    cl = catmull(pts)
    s = [0.0]
    for i in range(1, len(cl)):
        s.append(s[-1] + math.dist(cl[i], cl[i - 1]))
    L = s[-1]
    lo = T.value_noise(800, 1, cell=40, seed=seed * 7 + 1, octaves=2)[0]
    hi = T.value_noise(800, 1, cell=12, seed=seed * 7 + 2, octaves=1)[0]
    n = len(cl)
    for i in range(n):
        sa = s[i]
        j = min(799, int(sa * 2))
        a, b = cl[max(0, i - 1)], cl[min(n - 1, i + 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        tl = math.hypot(tx, ty) or 1.0
        nx, ny = -ty / tl, tx / tl
        disp = (3.0 * math.sin(2 * math.pi * sa / 71 + seed)
                + 2.0 * math.sin(2 * math.pi * sa / 29 + 2 * seed)
                + 3.0 * (lo[j] - 0.5) + 1.6 * tri(sa / 6.0))
        px, py = cl[i][0] + nx * disp, cl[i][1] + ny * disp
        r = half_base + 1.1 * math.sin(2 * math.pi * sa / 60 + seed) + 2.4 * (hi[j] - 0.5)
        if dead_end:
            r += 3.0 * smoothstep(L - 30, L, sa)
        stamp(px, py, r)


# ---------------------------------------------------------------- terrain build
def build():
    global FIELD
    t = time.time()
    nz = T.value_noise(W, H, cell=4, seed=11, octaves=2)        # canyon wall wobble
    nA = T.value_noise(W, H, cell=10, seed=21, octaves=2)        # mesa size cut
    nB = T.value_noise(W, H, cell=16, seed=23, octaves=2)        # mesa placement
    nC = norm01(T.value_noise(W, H, cell=25, seed=31, octaves=2))  # coast edge distance noise
    log(f"  noise fields: {time.time() - t:.2f} s")

    # -- coast: a large irregular island with a thin fringe, two coves per half
    # superellipse (p=6): nearly square with rounded corners; the noise fringe makes it irregular
    # edge distance varies 3..14 cells along every side (noise amplitude ~11, feature ~25 cells)
    sea_blob = [[abs(x - 124.5) ** 6 + abs(y - 124.5) ** 6 < 131.0 ** 6 for x in range(W)] for y in range(H)]
    land = [[sea_blob[y][x] and min(x, y, W - 1 - x, H - 1 - y) > 3 + 11 * nC[y][x]
             for x in range(W)] for y in range(H)]
    # coves (water bites) and headlands (land bumps), left half; mirrored later
    coves = OR(*[blob(cx, cy, r, r * 0.8, seed=100 + i, wobble=0.3)
                 for i, (cx, cy, r) in enumerate([(30, 6, 7), (74, 5, 6), (114, 8, 6), (18, 244, 7),
                                                  (62, 246, 6), (104, 243, 6), (4, 70, 6), (5, 150, 6)])])
    heads = OR(*[blob(cx, cy, r, r, seed=200 + i, wobble=0.3)
                 for i, (cx, cy, r) in enumerate([(40, 10, 8), (92, 241, 8), (12, 110, 7)])])
    heads = AND(heads, [[min(x, y, W - 1 - x, H - 1 - y) >= 4 for x in range(W)] for y in range(H)])
    land = OR(AND(land, NOT(coves)), heads)
    # water necks thinner than ~4 cells and land islets make enforce_rules and remove_unreachable
    # fight each other forever; an opening on the water mask (distance fields) removes them
    land = [[not v for v in row] for row in opening(NOT(land), 2)]
    land = keep_big(land, 200)
    log(f"  coast: {count(land)} land cells ({100.0 * count(land) / (W * H):.1f}% of map)")

    # -- canyon network: two loop branches (north and south) from the west basin to the centre
    #    line, plus side canyons; the east half is the mirror
    global FIELD
    FIELD = [[INF] * W for _ in range(H)]
    branches = [
        ([(36, 125), (52, 112), (70, 96), (92, 84), (112, 80), (126, 82)], 6.6, 11),   # north loop
        ([(36, 125), (52, 138), (70, 154), (92, 166), (112, 170), (126, 168)], 6.6, 12),  # south loop
        ([(70, 94), (62, 76), (50, 64), (36, 56), (26, 46), (22, 40)], 6.0, 13),      # NW box canyon
        ([(100, 82), (104, 66), (116, 52), (112, 38), (117, 26)], 5.8, 14),           # N box canyon
        ([(56, 156), (54, 172), (58, 188), (72, 200), (92, 205)], 6.0, 15),           # SW box canyon
        ([(82, 166), (88, 180), (104, 186), (118, 182)], 5.6, 16),                    # S box canyon
    ]
    for pts, hb, seed in branches:
        dead = seed in (13, 14, 15, 16)
        carve(pts, seed, hb, dead_end=dead)
    nw = norm01(T.value_noise(W, H, cell=6, seed=91, octaves=2))  # wall wiggle, amplitude ~3.5 cells
    cnet = [[FIELD[y][x] < 1.8 * (nz[y][x] - 0.5) + 3.5 * (nw[y][x] - 0.5) * 2 for x in range(W)]
            for y in range(H)]
    canyon = AND(cnet, land)
    # round basins at the two bases (the spawn floor)
    basin_w = AND(blob(36, 125, 17, 16, seed=51, wobble=0.18), land)
    log(f"  canyon floor: {count(canyon)} cells, west basin {count(basin_w)} cells")

    # -- tableland (level 1) and level-2 mesas
    tab = AND(land, NOT(canyon), NOT(basin_w))
    dtab = dist_to(NOT(tab))
    mesa = [[tab[y][x] and dtab[y][x] > 4.5 + 5 * nA[y][x] and nB[y][x] > 0.5 for x in range(W)]
            for y in range(H)]
    centre = AND(blob(124.5, 124, 28, 15, seed=61, wobble=0.22), tab, [[dtab[y][x] > 3.5 for x in range(W)]
                                                                       for y in range(H)])
    mesa = keep_big(OR(mesa, centre), 40)

    # -- tower buttes: a level-1 skirt with a level-2 top, standing in the two box-canyon pockets
    skirts = []
    for (cx, cy, seed) in ((24, 42, 71), (92, 205, 72)):
        sk = AND(blob(cx, cy, 6.8, 6.2, seed=seed, wobble=0.15), canyon)
        dsk = dist_to(NOT(sk))
        top = [[sk[y][x] and dsk[y][x] > 3.0 for x in range(W)] for y in range(H)]
        skirts.append((sk, top))
    tops = OR(*[t for _, t in skirts])

    g = T.new_grid(W, H)
    T.paint(g, land, 1)
    T.paint(g, canyon, 0)
    T.paint(g, basin_w, 0)
    for sk, _ in skirts:
        T.paint(g, sk, 1)
    # level 2: opening removes necks and tails narrower than ~4 cells (e.g. the centre tail)
    level2 = fill_small_holes(OR(opening(mesa, 2), tops))
    log(f"  level-2 opening: {count(mesa)} -> {count(opening(mesa, 2))} mesa cells (tower tops kept)")
    T.paint(g, level2, 2)
    T.mirror_lr(g)
    T.enforce_rules(g, border=2, symmetric=True)
    log(f"  build: {time.time() - t:.2f} s; level-2 components per half before repair: "
        f"{len([c for c in T.plateau_components(g, 2) if any(x <= LEFT_MAX for x, _ in c)])}")
    return g


# ---------------------------------------------------------------- stairs
def up_cell(s):
    return C.stair_cells(s)["upper"]


def pick(grid, level, comp, stairs, n):
    """Picks up to n stairs (left half) on one plateau component, spread out; mirrors each."""
    chosen = []
    for _ in range(n):
        cands = [s for s in T.stair_candidates(grid, level, stairs)
                 if up_cell(s) in comp and up_cell(s)[0] <= XMAX]
        if not cands:
            break
        if not chosen:
            s = min(cands, key=lambda c: (c["x"], c["y"], c["side"]))
        else:
            def spread(c):
                ux, uy = up_cell(c)
                return min((ux - up_cell(p)[0]) ** 2 + (uy - up_cell(p)[1]) ** 2 for p in chosen)
            s = max(cands, key=lambda c: (spread(c), -c["y"], -c["x"]))
        chosen.append(s)
        stairs.append(s)
        m = T.mirror_stair(s, W)
        if m != s:
            stairs.append(m)
    return len(chosen)


def place_stairs(grid, log_lines):
    stairs = []
    report = []
    for level in (1, 2):
        comps = sorted(T.plateau_components(grid, level), key=len, reverse=True)
        for comp in comps:
            if not any(x <= XMAX for x, _ in comp):
                continue
            size = len(comp)
            want = 6 if size > 2500 else 3 if size > 500 else 2 if size > 120 else 1
            got = pick(grid, level, comp, stairs, want)
            ys = [y for _, y in comp]
            report.append((level, size, min(ys), max(ys), want, got))
    return stairs, report


def repair(grid, stairs, spawns):
    """The terrain_tools_demo.py loop: enforce_rules -> drop invalid stairs (+ mirrors) ->
    remove_unreachable -> re-clear spawn squares; repeat until a round changes nothing."""
    sp1 = (spawns[0]["x"], spawns[0]["y"])
    for rnd in range(30):
        T.enforce_rules(grid, border=2, symmetric=True)
        reach = T.reachable(grid, stairs, sp1)
        broken = set()
        for s in stairs:
            c = C.stair_cells(s)
            if C.stair_error(grid, s) is not None or not {c["bottom"], c["upper"]} <= reach:
                broken.add(key(s))
        bad = broken | {key(T.mirror_stair(from_key(k), W)) for k in broken}
        stairs = [s for s in stairs if key(s) not in bad]
        n = T.remove_unreachable(grid, stairs, sp1, symmetric=True)
        before = [row[:] for row in grid]
        for sp in spawns:
            T.clear_square(grid, sp["x"], sp["y"], 6, 0)
        cleared = sum(1 for y in range(H) for x in range(W) if before[y][x] != grid[y][x])
        if n or broken or cleared:
            log(f"  repair round {rnd}: dropped {len(broken)} stair(s), remove_unreachable changed "
                f"{n} cell(s), spawn squares changed {cleared}")
            continue
        return stairs, rnd + 1
    # enforce_rules can re-create a small cut-off strip each round (it cycles). Accept the grid once
    # check_terrain() is clean after a final enforce + remove + clear pass.
    for rnd in range(30, 40):
        T.enforce_rules(grid, border=2, symmetric=True)
        T.remove_unreachable(grid, stairs, sp1, symmetric=True)
        for sp in spawns:
            T.clear_square(grid, sp["x"], sp["y"], 6, 0)
        if not T.check_terrain(grid, stairs, spawns):
            log(f"  repair: check_terrain clean after {rnd + 1} forced pass(es)")
            return stairs, rnd + 1
    raise RuntimeError("repair loop did not settle")


def key(s):
    return (s["x"], s["y"], s["side"], s["to"])


def from_key(k):
    return {"x": k[0], "y": k[1], "side": k[2], "to": k[3]}


def spawn_path_len(grid, stairs, a, b):
    """Shortest walking distance (BFS) with the movement rules of common.neighbors."""
    walk = C.walkable_grid(grid, stairs)
    tops = {}
    for s in stairs:
        c = C.stair_cells(s)
        tops[c["top"]] = c
    dist = {a: 0}
    dq = deque([a])
    while dq:
        cur = dq.popleft()
        if cur == b:
            return dist[cur]
        x, y = cur
        if cur in tops:
            nxt = [tops[cur]["bottom"], tops[cur]["upper"]]
        else:
            nxt = []
            for dx, dy in DIRS8:
                nx, ny = x + dx, y + dy
                if not (0 <= nx < W and 0 <= ny < H) or not walk[ny][nx]:
                    continue
                if (nx, ny) in tops:
                    c = tops[(nx, ny)]
                    if cur in (c["bottom"], c["upper"]):
                        nxt.append((nx, ny))
                    continue
                if grid[ny][nx] == grid[y][x]:
                    nxt.append((nx, ny))
        for n_ in nxt:
            if n_ not in dist:
                dist[n_] = dist[cur] + 1
                dq.append(n_)
    return None


def stats(grid, stairs, spawns, report):
    cnt = {v: 0 for v in (-1, 0, 1, 2)}
    for row in grid:
        for v in row:
            cnt[v] += 1
    total = W * H
    land = total - cnt[-1]
    log(f"  cells: water {cnt[-1]}, L0 {cnt[0]}, L1 {cnt[1]}, L2 {cnt[2]}; land {100.0 * land / total:.1f}%")
    for lvl in (1, 2):
        comps = T.plateau_components(grid, lvl)
        per = []
        for comp in comps:
            if len(comp) < 4:
                continue
            n_st = 0
            for s in stairs:
                if s["to"] == lvl and up_cell(s) in comp:
                    n_st += 1
            per.append((len(comp), n_st))
        per.sort(reverse=True)
        log(f"  plateau L{lvl} components: {len(per)}; (cells, stairs): {per[:14]}")
    left_st = [s for s in stairs if s["x"] < LEFT_MAX]
    log(f"  stairs: {len(stairs)} total (to 1: {sum(1 for s in stairs if s['to'] == 1)}, "
        f"to 2: {sum(1 for s in stairs if s['to'] == 2)}); left half {len(left_st)}")
    p1, p2 = (spawns[0]["x"], spawns[0]["y"]), (spawns[1]["x"], spawns[1]["y"])
    log(f"  spawn-to-spawn shortest path: {spawn_path_len(grid, stairs, p1, p2)} steps")
    for r in report:
        if r[-1] < r[-2]:
            log(f"  note: L{r[0]} comp size {r[1]} (y {r[2]}..{r[3]}) wanted {r[4]} got {r[5]}")


def main():
    grid = build()
    stairs, report = place_stairs(grid, None)
    log(f"  stairs placed: {len(stairs)}")
    spawns = [{"player": 1, "x": 36, "y": 125}, {"player": 2, "x": W - 1 - 36, "y": 125}]
    for sp in spawns:
        T.clear_square(grid, sp["x"], sp["y"], 6, 0)
    stairs, rounds = repair(grid, stairs, spawns)
    log(f"  repair settled after {rounds} round(s)")
    msgs = T.check_terrain(grid, stairs, spawns)
    if msgs:
        for m in msgs:
            log("  check_terrain: " + m[:160])
    assert msgs == [], "check_terrain reports problems"
    stats(grid, stairs, spawns, report)
    T.save(HERE, grid, stairs, spawns)
    log(f"  wrote heightmap.txt, stairs.json, spawns.json to {HERE} ({time.time() - T0:.1f} s total)")


if __name__ == "__main__":
    main()
