#!/usr/bin/env python3
"""Level design for the 'archipelago' map: heightmap.txt, stairs.json, spawns.json (deterministic).

Run from the project root:
    python3 tools/mapgen/maps/archipelago/design.py

The left half (x < 125) is painted from noisy ellipses, lobes, bridges and plateaus, then mirrored
onto the right half. The repair loop is the one from terrain_tools_demo.py, with stair picking
added: enforce_rules -> drop broken stairs -> pick stairs for plateaus without one -> remove
unreachable land -> re-clear the spawn bases, until a round changes nothing.
"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MAPGEN = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, MAPGEN)
import common as C  # noqa: E402
import terrain_tools as T  # noqa: E402

W, H = 250, 250
LEFT = W // 2            # x < LEFT is painted by hand, x >= LEFT is its mirror
STAIR_MAX_X = 122        # stairs are only picked left of the seam; their mirrors go right
SPAWN1 = (30, 125)       # player 2 mirrors to (W - 1 - 30, 125)
BASE_HALF = 6            # clear_square half-size: a 13x13 flat base around each spawn
DIRS4 = ((1, 0), (-1, 0), (0, 1), (0, -1))


# ---------------------------------------------------------------- mask helpers
def empty():
    return [[False] * W for _ in range(H)]


def _or(a, b):
    return [[a[y][x] or b[y][x] for x in range(W)] for y in range(H)]


def _minus(a, b):
    return [[a[y][x] and not b[y][x] for x in range(W)] for y in range(H)]


def _left(m):
    return [[m[y][x] and x < LEFT for x in range(W)] for y in range(H)]


_NOISE = {}


def _noise(k):
    """Four shared value-noise fields (cell 10, 3 octaves); cheap to reuse across shapes."""
    if k not in _NOISE:
        _NOISE[k] = T.value_noise(W, H, cell=7, seed=100 + k, octaves=3)
    return _NOISE[k]


def organic(cx, cy, rx, ry, seed, amp=0.45):
    """Ellipse whose outline is pushed in and out by value noise, so the coast is irregular.
    Only the left half is produced."""
    n = _noise(seed % 4)
    m = empty()
    for y in range(max(0, int(cy - ry) - 3), min(H, int(cy + ry) + 4)):
        for x in range(max(0, int(cx - rx) - 3), min(LEFT, int(cx + rx) + 4)):
            r = math.hypot((x - cx) / rx, (y - cy) / ry)
            m[y][x] = r + amp * (n[y][x] - 0.5) * 2 <= 1.0
    return m


def lobe(cx, cy, rx, ry, seed):
    """A bulge or bay built from T.blob_mask (left half only)."""
    return _left(T.blob_mask(W, H, cx, cy, rx, ry, seed=seed, wobble=0.2))


def _stamp(m, cx, cy, r):
    for y in range(max(0, int(cy - r) - 1), min(H, int(cy + r) + 2)):
        for x in range(max(0, int(cx - r) - 1), min(LEFT, int(cx + r) + 2)):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                m[y][x] = True


def winding(a, b, seed, islet_r=None, pinch=True):
    """Winding isthmus from a to b (left half only). The centre line swings sideways by a sine
    (amplitude 5-8 cells, tapering to the ends so the endpoints stay put) and is stamped with discs
    of radius 2.5..4.5 (width 5..9). One pinch of radius 2.2 (width 4-5) sits near the middle.
    islet_r adds a small blob fused into the bridge midway."""
    rng = random.Random(f"isthmus:{seed}")
    (ax, ay), (bx, by) = a, b
    L = math.hypot(bx - ax, by - ay)
    px, py = -(by - ay) / L, (bx - ax) / L
    amp = min(rng.uniform(5, 8), L / 4)
    k = rng.uniform(1.0, 2.0)
    ph = rng.uniform(0, 2 * math.pi)
    k2 = rng.uniform(2, 4)
    ph2 = rng.uniform(0, 2 * math.pi)
    pinch_t = rng.uniform(0.42, 0.58)
    side = rng.choice((-1, 1))
    field = _noise(seed % 4)
    m = empty()
    n = max(6, int(L / 1.2))
    for i in range(n + 1):
        t = i / n
        off = amp * math.sin(2 * math.pi * k * t + ph) * math.sin(math.pi * t)
        cx = ax + (bx - ax) * t + px * off
        cy = ay + (by - ay) * t + py * off
        r = 3.5 + 0.9 * math.sin(2 * math.pi * k2 * t + ph2) + 0.8 * (field[int(cy)][int(cx)] - 0.5)
        r = min(4.5, max(2.5, r))
        if pinch and abs(t - pinch_t) < 0.04:
            r = 2.2
        _stamp(m, cx, cy, r)
    if islet_r:
        mx = (ax + bx) / 2 + px * off_mid(rng, islet_r) * side
        my = (ay + by) / 2 + py * off_mid(rng, islet_r) * side
        m = _or(m, _left(T.blob_mask(W, H, mx, my, islet_r, islet_r * 0.8, seed=seed, wobble=0.2)))
    return m


def off_mid(rng, islet_r):
    return islet_r * rng.uniform(0.4, 0.7)


def plateau(*parts):
    """Irregular level-1/2 shape: union of organic blobs given as (cx, cy, rx, ry, seed)."""
    m = empty()
    for cx, cy, rx, ry, seed in parts:
        m = _or(m, organic(cx, cy, rx, ry, seed))
    return m


# ---------------------------------------------------------------- heights
def build_heights():
    isles = [
        organic(40, 125, 31, 36, 1),       # west home island (about 60x70)
        organic(124, 125, 37, 35, 3),      # central island, crosses the seam
        organic(74, 80, 12, 8, 5),         # north chain 1
        organic(100, 80, 10, 7, 6),        # north chain 2
        organic(76, 170, 12, 9, 7),        # south chain 1
        organic(104, 178, 10, 7, 8),       # south chain 2
        organic(40, 38, 28, 18, 9),        # north-west reef (corner island)
        organic(100, 36, 20, 14, 10),      # north-east reef (corner island)
        organic(50, 216, 24, 16, 11),      # south-west isle (corner island)
        organic(106, 222, 16, 10, 12),     # south-east isle (corner island)
        organic(60, 60, 12, 10, 13),       # medium island, north sea
        organic(75, 200, 13, 10, 14),      # medium island, south sea
        organic(80, 125, 5, 7, 15),        # small medium island, mid-sea between home and centre
        lobe(30, 96, 9, 6, 101),           # home north-west bulge
        lobe(50, 152, 8, 6, 102),          # home south-east bulge
        lobe(104, 104, 12, 8, 111),        # central north-west shoulder
        lobe(106, 150, 12, 9, 112),        # central south-west shoulder
    ]
    land = empty()
    for m in isles:
        land = _or(land, m)

    # bays and lagoons (water). Lagoon of the home island is >= 10 cells from the spawn.
    water = empty()
    for m in (organic(72, 140, 8, 7, 103),    # deep bay, home east coast
              organic(12, 128, 6, 8, 105),    # deep bay, home west coast
              organic(40, 146, 7, 7, 104),    # home lagoon, fully inside the island
              organic(100, 134, 4, 3, 113)):  # central lagoon
        water = _or(water, m)
    land = _minus(land, water)

    # winding land bridges (the chokepoints and loops), all as left-half isthmuses
    bridges = empty()
    for a, b, seed, islet in (
        ((56, 98), (68, 82), 1, None),        # home -> north chain 1
        ((84, 80), (92, 80), 2, None),        # north chain 1 -> north chain 2
        ((102, 84), (108, 98), 3, 6),         # north chain 2 -> central (north lane)
        ((52, 150), (68, 168), 4, None),      # home -> south chain 1
        ((84, 172), (97, 176), 5, None),      # south chain 1 -> south chain 2
        ((108, 174), (110, 156), 6, 5),       # south chain 2 -> central (south lane)
        ((56, 46), (70, 76), 7, 7),           # north-west reef -> north chain 1
        ((100, 46), (100, 74), 8, None),      # north-east reef -> north chain 2
        ((70, 176), (56, 206), 9, None),      # south chain 1 -> south-west isle
        ((112, 180), (106, 216), 10, 6),      # south chain 2 -> south-east isle
        ((90, 40), (78, 74), 11, None),       # north-east reef -> north chain 1 (loop)
        ((44, 158), (46, 204), 12, 7),        # home south tip -> south-west isle (loop)
        ((72, 218), (92, 220), 13, None),     # south-west isle <-> south-east isle (loop)
        ((66, 66), (68, 76), 14, None),       # medium north -> north chain 1
        ((76, 192), (76, 177), 15, None),     # medium south -> south chain 1
        ((84, 204), (96, 218), 16, None),     # medium south -> south-east isle
        ((68, 122), (76, 122), 17, None),     # home -> mid-sea island
        ((84, 126), (92, 126), 18, None),     # mid-sea island -> central
    ):
        bridges = _or(bridges, winding(a, b, seed, islet_r=islet))
    land = _or(land, bridges)

    grid = T.new_grid(W, H)
    T.paint(grid, land, 0)

    # level 1 (irregular, 3-4 blobs on the big islands), level 2 only on level 1
    level1 = [
        plateau((28, 101, 13, 9, 21)),      # home north-west plateau
        plateau((124, 122, 28, 21, 31)),                         # central highland (crosses the seam)
        plateau((76, 73, 6, 3, 41)),                             # mesa on north chain 1
        plateau((104, 183, 5, 3, 42)),                           # mesa on south chain 2's south coast
        plateau((38, 24, 11, 6, 51), (52, 26, 7, 5, 52)),        # north-west reef plateau (north coast)
        plateau((100, 27, 11, 6, 53), (112, 31, 6, 4, 54)),      # north-east reef plateau (north coast)
        plateau((30, 216, 7, 7, 55)),       # south-west isle plateau (west coast)
        plateau((108, 226, 8, 5, 57)),      # south-east isle plateau (south coast)
        plateau((52, 68, 7, 6, 59), (50, 64, 6, 5, 61)),         # medium north plateau (west coast)
        plateau((70, 206, 8, 5, 62)),       # medium south plateau (south coast)
    ]
    level2 = [
        plateau((26, 101, 6, 5, 22)),                            # home lookout hill (>= 80 cells)
        plateau((122, 121, 16, 11, 32)),                         # central summit (>= 450 cells)
    ]
    for m in level1:
        T.paint(grid, m, 1, only_where={0})
    for m in level2:
        T.paint(grid, m, 2, only_where={1})
    T.mirror_lr(grid)
    return grid


# ---------------------------------------------------------------- stairs
def _key(s):
    return (s["x"], s["y"], s["side"], s["to"])


def _from_key(k):
    return {"x": k[0], "y": k[1], "side": k[2], "to": k[3]}


def _touch(a, b):
    """True if two stairs share a cell or have a cell 4-adjacent to one of the other's."""
    cb = set(C.stair_cells(b).values())
    for x, y in C.stair_cells(a).values():
        if (x, y) in cb:
            return True
        for dx, dy in DIRS4:
            if (x + dx, y + dy) in cb:
                return True
    return False


def _blocked(stairs):
    out = set()
    for s in stairs:
        for x, y in C.stair_cells(s).values():
            out.add((x, y))
            for dx, dy in DIRS4:
                out.add((x + dx, y + dy))
    return out


def drop_broken(grid, stairs, reach):
    """Drops stairs that are now invalid or unreachable, together with their mirror."""
    broken = set()
    for s in stairs:
        c = C.stair_cells(s)
        if C.stair_error(grid, s) is not None or not {c["bottom"], c["upper"]} <= reach:
            broken.add(_key(s))
    bad = broken | {_key(T.mirror_stair(_from_key(k), W)) for k in broken}
    return [s for s in stairs if _key(s) not in bad], len(broken)


def pick_stairs(grid, stairs, sp1):
    """Adds stairs (with mirrors) so that every plateau component that can be reached has one
    per ~120 cells, spread out. Components that are only reachable through water or are cut off
    get nothing and are flattened by remove_unreachable. Reachability is recomputed per level, so
    level-2 stairs can start on the level-1 ground that the level-1 stairs just opened."""
    stairs = list(stairs)
    for level in (1, 2):
        reach = T.reachable(grid, stairs, sp1)
        cands = [s for s in T.stair_candidates(grid, level, stairs)
                 if C.stair_cells(s)["bottom"] in reach and s["x"] <= STAIR_MAX_X]
        for comp in T.plateau_components(grid, level):
            if not any(x < LEFT for x, _ in comp):
                continue                          # its mirror component is handled with its twin
            size = len(comp)
            want = 1 if size < 120 else (2 if size < 300 else 3)

            def mine():
                return [s for s in stairs if s["to"] == level and C.stair_cells(s)["upper"] in comp
                        and s["x"] <= STAIR_MAX_X]

            while len(mine()) < want:
                blocked = _blocked(stairs)
                pool = [s for s in cands
                        if C.stair_cells(s)["upper"] in comp
                        and not any(c in blocked for c in C.stair_cells(s).values())]
                if not pool:
                    break
                anchors = [C.stair_cells(s)["upper"] for s in stairs
                           if s["to"] == level and C.stair_cells(s)["upper"] in comp]
                if anchors:
                    def score(s):
                        u = C.stair_cells(s)["upper"]
                        return (min((u[0] - a[0]) ** 2 + (u[1] - a[1]) ** 2 for a in anchors),
                                -s["y"], -s["x"])
                    pool.sort(key=score, reverse=True)
                else:
                    cx = sum(x for x, _ in comp) / size
                    cy = sum(y for _, y in comp) / size
                    pool.sort(key=lambda s: ((C.stair_cells(s)["upper"][0] - cx) ** 2
                                             + (C.stair_cells(s)["upper"][1] - cy) ** 2,
                                             s["y"], s["x"]))
                placed = False
                for s in pool:
                    m = T.mirror_stair(s, W)
                    if C.stair_error(grid, m) is not None or C.stair_cells(m)["bottom"] not in reach:
                        continue
                    if _touch(s, m) or any(_touch(p, q) for p in (s, m) for q in stairs):
                        continue
                    stairs = stairs + [s, m]
                    placed = True
                    break
                if not placed:
                    break
    return stairs


def settle(grid, spawns):
    """Repair loop (terrain_tools_demo.py), with stair picking. Ends on a round that changes nothing."""
    sp1 = (spawns[0]["x"], spawns[0]["y"])
    stairs = []
    for rnd in range(40):
        before = [row[:] for row in grid]
        T.enforce_rules(grid, border=2, symmetric=True)
        stairs, nbroken = drop_broken(grid, stairs, T.reachable(grid, stairs, sp1))
        n_before = len(stairs)
        stairs = pick_stairs(grid, stairs, sp1)
        added = len(stairs) - n_before
        n = T.remove_unreachable(grid, stairs, sp1, symmetric=True)
        for sp in spawns:
            T.clear_square(grid, sp["x"], sp["y"], BASE_HALF, 0)
        changed = sum(1 for y in range(H) for x in range(W) if before[y][x] != grid[y][x])
        if n or nbroken or added or changed:
            print(f"  repair round {rnd}: dropped {nbroken} stair(s), added {added} stair(s), "
                  f"remove_unreachable changed {n} cell(s), grid cells changed {changed}")
            continue
        return stairs
    raise RuntimeError("repair loop did not settle in 40 rounds")


# ---------------------------------------------------------------- report
def report(grid, stairs, spawns):
    counts = {v: 0 for v in (-1, 0, 1, 2)}
    for row in grid:
        for v in row:
            counts[v] += 1
    total = W * H
    print("cells per height:", ", ".join(f"{v}={counts[v]}" for v in (-1, 0, 1, 2)))
    print(f"land {total - counts[-1]} cells = {100.0 * (total - counts[-1]) / total:.1f}% of the map")
    for level in (1, 2):
        comps = T.plateau_components(grid, level)
        sizes = sorted((len(c) for c in comps), reverse=True)
        print(f"level >= {level}: {len(comps)} plateau component(s), sizes {sizes}")
    for level in (1, 2):
        n = sum(1 for s in stairs if s["to"] == level)
        print(f"stairs to level {level}: {n}")
    print(f"stairs total: {len(stairs)}")
    sp1 = (spawns[0]["x"], spawns[0]["y"])
    sp2 = (spawns[1]["x"], spawns[1]["y"])
    dist, _ = T._bfs(grid, stairs, sp1)
    print(f"spawn 1 {sp1}, spawn 2 {sp2}, shortest spawn-to-spawn path: "
          f"{dist.get(sp2, 'unreachable')} steps")


def main():
    grid = build_heights()
    spawns = [{"player": 1, "x": SPAWN1[0], "y": SPAWN1[1]},
              {"player": 2, "x": W - 1 - SPAWN1[0], "y": SPAWN1[1]}]
    for sp in spawns:
        T.clear_square(grid, sp["x"], sp["y"], BASE_HALF, 0)
    stairs = settle(grid, spawns)
    problems = T.check_terrain(grid, stairs, spawns)
    assert problems == [], problems
    report(grid, stairs, spawns)
    T.save(HERE, grid, stairs, spawns)
    print(T.ascii_preview(grid, stairs, spawns, max_cols=100))
    print(f"wrote {HERE}/heightmap.txt, stairs.json, spawns.json")


if __name__ == "__main__":
    main()
