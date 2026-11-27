#!/usr/bin/env python3
"""Level design for the 250x250 "kingdoms" map (continent, 4 players, 4 height levels). Deterministic.

Run from the project root:
    python3 tools/mapgen/maps/kingdoms/design.py

Layout (an RTS map in the spirit of Age of Empires):

    sea ring, wavy coast with bays
    +-----------------------------------------------+
    | A  base           NORTH RIDGE          base  B |
    |    shelf (1-2)    (levels 1-2)    shelf (1-2)  |
    |                                                |
    | WEST LAKE   hills    MOUNTAIN    hills  EAST LAKE|
    |  + river            1 > 2 > 3                  |
    |                     (summit gold)              |
    | C  base           SOUTH RIDGE          base  D |
    +-----------------------------------------------+

Only the top-left quadrant is painted. It is mirrored top-bottom (y <-> 249 - y) and then left-right
(x <-> 249 - x), so the four bases see the same terrain. Cliffs only face south, so stairs are chosen
after the mirrors, on the left half, and mirrored left-right (the validator checks that symmetry).
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MAPGEN = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, MAPGEN)
import common as C  # noqa: E402
import terrain_tools as T  # noqa: E402

W = H = 250
MID = 124                         # x <= 124 / y <= 124 is the painted quadrant
CX = CY = 124.5                   # map centre
BASE = 34                         # bases at (34, 34) and its three mirrors
SPAWNS = [(BASE, BASE), (W - 1 - BASE, BASE), (BASE, H - 1 - BASE), (W - 1 - BASE, H - 1 - BASE)]
SPAWN_HALF = 6                    # 13x13 cleared base square (validator needs 9x9)
BASE_CLEAR = 14                   # open flat ground around a base

# ---------------------------------------------------------------- noise
N_COAST = T.value_noise(W, H, cell=26, seed=701, octaves=3)
N_RIVER = T.value_noise(W, 3, cell=22, seed=702, octaves=2)[1]


# ---------------------------------------------------------------- mask helpers
def grid_mask(fn):
    return [[bool(fn(x, y)) for x in range(W)] for y in range(H)]


def quadrant(mask):
    return [[mask[y][x] and x <= MID and y <= MID for x in range(W)] for y in range(H)]


def or_masks(*ms):
    return [[any(m[y][x] for m in ms) for x in range(W)] for y in range(H)]


def and_mask(a, b):
    return [[a[y][x] and b[y][x] for x in range(W)] for y in range(H)]


def erode(mask, r):
    """Cells whose whole (2r+1)^2 neighbourhood is inside mask."""
    out = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if not mask[y][x]:
                continue
            ok = True
            for dy in range(-r, r + 1):
                for dx in range(-r, r + 1):
                    nx, ny = x + dx, y + dy
                    if not (0 <= nx < W and 0 <= ny < H) or not mask[ny][nx]:
                        ok = False
                        break
                if not ok:
                    break
            out[y][x] = ok
    return out


# T.blob_mask only scans the box (radius + 2 cells): a large wobble pushes the outline out of that box,
# where it gets cut flat. Keep it small and get the irregular outline from several overlapping blobs.
WOBBLE = 0.12


def blob(cx, cy, rx, ry, seed, wobble=WOBBLE):
    return T.blob_mask(W, H, cx, cy, rx, ry, seed=seed, wobble=min(wobble, WOBBLE))


def union_blobs(specs, seed0, wobble=WOBBLE):
    out = [[False] * W for _ in range(H)]
    for i, (cx, cy, rx, ry) in enumerate(specs):
        out = or_masks(out, blob(cx, cy, rx, ry, seed0 + i, wobble))
    return out


def level_mask(g, level):
    return grid_mask(lambda x, y: g[y][x] >= level)


def mirror_tb(g):
    """Copies the top half onto the bottom half (y <-> H - 1 - y)."""
    for y in range(H // 2):
        g[H - 1 - y] = g[y][:]


def symmetrize(g):
    """Copies the painted top-left quadrant onto the three others. Done after every painting step,
    so that the next step (which erodes the levels below) sees the whole map, not a cut quadrant."""
    mirror_tb(g)
    T.mirror_lr(g)


def stair_pair_touches(a, b):
    cb = set(C.stair_cells(b).values())
    for (x, y) in C.stair_cells(a).values():
        if (x, y) in cb:
            return True
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (x + dx, y + dy) in cb:
                return True
    return False


# ---------------------------------------------------------------- terrain pieces
def continent(x, y):
    """Noisy superellipse filling most of the map; the coast wanders by ~10 cells."""
    if not (3 <= x <= W - 4 and 3 <= y <= H - 4):
        return False
    u = abs(x - CX) / 120.0
    v = abs(y - CY) / 120.0
    d = (u ** 5 + v ** 5) ** 0.2
    return d < 1.0 + (N_COAST[y][x] - 0.5) * 0.16


def west_lake_and_river():
    """A lake between the two west bases and a river winding from it towards the mountain foot,
    with two fords. Painted on the top quadrant only; the mirror closes the lake."""
    lake = union_blobs([(26, 124, 11, 16), (34, 114, 8, 8), (22, 110, 6, 7)], 810, wobble=0.3)
    river = [[False] * W for _ in range(H)]
    fords = (52, 66)
    for x in range(30, 80):
        yr = 121.0 - 6.0 * math.sin((x - 30) / 11.0) - 5.0 * (N_RIVER[x] - 0.5)
        w = 1.6 + 1.4 * N_RIVER[(x * 3) % W]
        if min(abs(x - f) for f in fords) < 3.5:
            continue
        for y in range(int(yr - w), int(yr + w) + 1):
            if abs(y - yr) < w:
                river[y][x] = True
    return or_masks(lake, river)


def build_terrain(log):
    g = T.new_grid(W, H)

    # 1. continent and bays
    T.paint(g, grid_mask(continent), 0)
    bays = union_blobs([(70, 9, 12, 5), (9, 72, 5, 11)], 800)
    T.paint(g, quadrant(bays), -1, only_where={0})
    symmetrize(g)

    # 2. level 1: north ridge (between the two north bases), base shelves, field hills, mountain
    ridge = union_blobs([(94, 42, 13, 8), (108, 35, 12, 9), (124, 40, 11, 8), (102, 49, 8, 5),
                         (84, 46, 7, 5), (116, 28, 8, 5)], 820)
    shelf = union_blobs([(60, 54, 9, 7), (54, 62, 7, 6), (66, 50, 6, 5)], 830)
    hills = union_blobs([(76, 84, 8, 6), (84, 78, 6, 5), (50, 92, 6, 5)], 840)
    mountain = union_blobs([(CX, CY, 40, 34), (98, 110, 20, 16), (112, 94, 18, 13), (90, 124, 12, 14),
                            (124, 88, 12, 8), (104, 96, 10, 9), (86, 112, 9, 8)], 850)
    l1 = or_masks(ridge, shelf, hills, mountain)
    T.paint(g, quadrant(l1), 1, only_where={0})
    symmetrize(g)

    # 3. level 2: ridge crest, base knolls, a hill top, the mountain's high shoulder
    crest = union_blobs([(110, 37, 8, 5), (122, 40, 6, 4)], 860)
    knoll = union_blobs([(60, 55, 4, 3)], 870)
    hilltop = union_blobs([(78, 82, 4, 3)], 875)
    shoulder = union_blobs([(CX, CY, 26, 22), (108, 112, 13, 10), (100, 122, 9, 9), (118, 104, 10, 7)], 880)
    safe1 = erode(level_mask(g, 1), 3)
    T.paint(g, and_mask(quadrant(or_masks(crest, knoll, hilltop, shoulder)), safe1), 2, only_where={1})
    symmetrize(g)

    # 4. level 3: the summit
    summit = union_blobs([(CX, CY, 13, 10), (114, 118, 8, 6), (120, 112, 6, 5)], 890)
    safe2 = erode(level_mask(g, 2), 3)
    T.paint(g, and_mask(quadrant(summit), safe2), 3, only_where={2})
    symmetrize(g)

    # 5. west lake and river (water only over flat ground)
    T.paint(g, quadrant(west_lake_and_river()), -1, only_where={0})

    # 6. the base: open flat ground
    for x in range(BASE - BASE_CLEAR, BASE + BASE_CLEAR + 1):
        for y in range(BASE - BASE_CLEAR, BASE + BASE_CLEAR + 1):
            if 0 <= x <= MID and 0 <= y <= MID and g[y][x] != 0 and math.hypot(x - BASE, y - BASE) <= BASE_CLEAR:
                g[y][x] = 0

    symmetrize(g)
    T.enforce_rules(g, border=3, symmetric=True)
    log("terrain built: continent, bays, ridges, shelves, hills, 3-step mountain, lakes, rivers")
    return g


# ---------------------------------------------------------------- stairs
def place_stairs(g, stairs, log):
    """Stairs spread along the south edge of every plateau component (left half, mirrored).
    Big components get several, so a plateau is never a single chokepoint."""
    for level in range(1, C.MAX_LEVEL + 1):
        for comp in T.plateau_components(g, level):
            left = [c for c in comp if c[0] <= MID]
            if not left:
                continue
            edge = [(x, y) for (x, y) in left
                    if g[y][x] == level and (y + 1 >= H or g[y + 1][x] < level)]
            if not edge:
                continue
            xs = [x for x, _ in edge]
            lo, hi = min(xs), max(xs)
            span = hi - lo
            n = max(1, round(span / 16.0)) if span >= 6 else 1
            if len(left) >= 120:
                n = max(n, 2)
            # also climb from the north: plateaus are reached from both sides of the map
            ys = sorted({y for _, y in edge})
            groups = [edge]
            if len(left) >= 400 and len(ys) > 1:
                mid_y = (ys[0] + ys[-1]) / 2
                groups = [[c for c in edge if c[1] < mid_y], [c for c in edge if c[1] >= mid_y]]
            for grp in groups:
                if not grp:
                    continue
                gx = [x for x, _ in grp]
                glo, ghi = min(gx), max(gx)
                gspan = ghi - glo
                for i in range(n):
                    tx = glo + gspan * (i + 0.5) / n
                    near = min(grp, key=lambda c: (abs(c[0] - tx), -c[1]))
                    cand = T.nearest_stair(g, level, near, stairs, side=None, component=comp)
                    if cand is None:
                        continue
                    mir = T.mirror_stair(cand, W)
                    pair = [cand] if mir == cand else [cand, mir]
                    if any(stair_pair_touches(p, q) for p in pair for q in stairs):
                        continue
                    if len(pair) == 2 and stair_pair_touches(cand, mir):
                        continue
                    stairs.extend(pair)
    log(f"stairs placed: {len(stairs)}")
    return stairs


# ---------------------------------------------------------------- repair loop
def _key(s):
    return (s["x"], s["y"], s["side"], s["to"])


def _from_key(k):
    return {"x": k[0], "y": k[1], "side": k[2], "to": k[3]}


def repair(g, stairs, spawns, log):
    sp1 = (spawns[0]["x"], spawns[0]["y"])
    for rnd in range(40):
        T.enforce_rules(g, border=3, symmetric=True)
        reach = T.reachable(g, stairs, sp1)
        broken = set()
        for s in stairs:
            c = C.stair_cells(s)
            if C.stair_error(g, s) is not None or not {c["bottom"], c["upper"]} <= reach:
                broken.add(_key(s))
        bad = broken | {_key(T.mirror_stair(_from_key(k), W)) for k in broken}
        stairs = [s for s in stairs if _key(s) not in bad]
        n = T.remove_unreachable(g, stairs, sp1, symmetric=True)
        before = [row[:] for row in g]
        for sp in spawns:
            T.clear_square(g, sp["x"], sp["y"], SPAWN_HALF, 0)
        cleared = sum(1 for y in range(H) for x in range(W) if before[y][x] != g[y][x])
        if n or broken or cleared:
            log(f"  repair round {rnd}: dropped {len(broken)} stair(s), remove_unreachable changed "
                f"{n} cell(s), spawn squares changed {cleared}")
            continue
        return stairs
    raise RuntimeError("repair loop did not settle")


# ---------------------------------------------------------------- main
def main():
    def log(msg=""):
        print(msg, flush=True)

    g = build_terrain(log)
    spawns = [{"player": i + 1, "x": x, "y": y} for i, (x, y) in enumerate(SPAWNS)]
    for sp in spawns:
        T.clear_square(g, sp["x"], sp["y"], SPAWN_HALF, 0)

    stairs = place_stairs(g, [], log)
    stairs = repair(g, stairs, spawns, log)

    assert all(g[y][x] == g[y][W - 1 - x] for y in range(H) for x in range(W)), "not symmetric"
    msgs = T.check_terrain(g, stairs, spawns)
    for m in msgs:
        log("check_terrain: " + m[:200])
    assert not [m for m in msgs if "(warn)" not in m], "check_terrain reports problems"
    T.save(HERE, g, stairs, spawns)

    log("")
    counts = {v: sum(row.count(v) for row in g) for v in range(-1, C.MAX_LEVEL + 1)}
    land = sum(v for k, v in counts.items() if k >= 0)
    log("cells: " + ", ".join(f"h{k} {v}" for k, v in counts.items()) + f"; land {100.0 * land / (W * H):.1f}%")
    for level in range(1, C.MAX_LEVEL + 1):
        comps = T.plateau_components(g, level)
        ups = {C.stair_cells(s)["upper"] for s in stairs if s["to"] == level}
        served = sum(1 for comp in comps if any(u in comp for u in ups))
        n = sum(1 for s in stairs if s["to"] == level)
        log(f"level {level}: {len(comps)} plateau(s), {served} with a stair, {n} stairs")
    dist, _ = T._bfs(g, stairs, SPAWNS[0], set())
    for i, sp in enumerate(SPAWNS[1:], start=2):
        log(f"shortest spawn1->spawn{i} path: {dist.get(sp)} steps")
    log("")
    log(T.ascii_preview(g, stairs, spawns, max_cols=100))


if __name__ == "__main__":
    main()
