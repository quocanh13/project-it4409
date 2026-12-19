#!/usr/bin/env python3
"""Generates tools/mapgen/data/resources.json for the Highlands map (terrain v2).

Usage (from the project root):
    python3 tools/mapgen/place_resources.py

Design
- Zones are derived from the data: water distance (coast), height levels, stairs, spawn squares,
  the summit ring, and BFS reachability. Only a few lane corridors are written as rectangles.
- The left half (x <= 28) is designed; every object is mirrored to (59 - x, y) so the map is exactly fair.
- Authored objects (gold clusters, goldmines, sheep flocks) are checked with the same acceptance rules.
- Forests are seeded blobs (irregular outlines) grown inside coastal / headland / peninsula zones.
- A blob cell (or pair) is accepted only if no walkable land is cut off from spawn 1 and every blocker
  keeps a harvest cell reachable from spawn 1. Fixed seed, so the output is deterministic.
"""
import os
import random
import sys
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import game.tools.mapgen.common as common  # noqa: E402  (shared library, read-only)

DATA = os.path.join(HERE, "data")
SEED = 4409
W = 60
DIRS4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
DIRS8 = [(dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (dx, dy) != (0, 0)]

TREE_TYPES = ["tree1", "tree2", "tree3", "tree4"]
TREE_MIRROR = {"tree1": "tree2", "tree2": "tree1", "tree3": "tree4", "tree4": "tree3"}
GOLD_MIRROR = {"gold_stone1": "gold_stone2", "gold_stone2": "gold_stone1",
               "gold_stone3": "gold_stone4", "gold_stone4": "gold_stone3",
               "gold_stone5": "gold_stone6", "gold_stone6": "gold_stone5"}
GOLD_TYPES = ["gold_stone%d" % i for i in range(1, 7)]

# ------------------------------------------------------------------ authored objects (left half)
# Base NW gold cluster (4 stones, ~6 steps from spawn 1, outside the 9x9 spawn square).
GOLD_BASE = [(3, 14), (7, 14), (4, 15), (6, 15)]
# Natural expansion plateau (level 1): a compact 2x2 cluster on the east part of the plateau.
GOLD_NATURAL = [(16, 17), (17, 17), (16, 18), (17, 18)]
# Centre level-1 plateau rim, south-west part (kept >= 3 cells from the summit).
GOLD_CENTRE = [(26, 22), (27, 21)]
# Summit (level 2) gold next to the goldmines.
GOLD_SUMMIT = [(28, 16), (28, 18)]
# North hill (level 1), contested prize.
GOLD_HILL = [(28, 5), (28, 7)]
# Contested gold in the lanes.
GOLD_LANES = [(21, 4), (24, 4), (20, 34)]
GOLD_AUTH = GOLD_BASE + GOLD_NATURAL + GOLD_CENTRE + GOLD_SUMMIT + GOLD_HILL + GOLD_LANES

GOLDMINES = [(27, 14)]  # footprint x 26..28 on the summit row 14; mirror (32, 14) covers x 31..33

# Sheep flocks (non-blocking). Every coordinate is checked to be land.
SHEEP = [
    (4, 25), (6, 25), (5, 26), (7, 26),      # starting flock, south-west of the base (4 per player)
    (23, 6), (24, 7), (23, 8),               # contested flock, north lane
    (22, 32), (21, 33), (22, 34),            # contested flock, south lane (west of the pond)
    (15, 23), (14, 24), (16, 24),            # field flock between base and centre
]

# Keep-out rectangles (x0, x1, y0, y1) inclusive, left half; mirrored automatically.
# Lanes, the north passage, the base-centre band, the approach to the centre stairs, the valley.
KEEP = [
    (9, 12, 9, 13),     # north passage out of the base
    (9, 24, 22, 25),    # base -> centre band
    (17, 24, 26, 31),   # approach to the centre stairs
    (19, 23, 12, 21),   # valley between natural plateau and centre
    (16, 29, 5, 11),    # north lane core (contested: gold and sheep only)
]

# Forest zones (x0, x1, y0, y1), left half: coasts, headlands, field, south pond, south peninsula.
# (name, rect, number of groves, min size, max size)
# Ellipses (cx, cy, rx, ry) with a noisy outline. Left half only; mirrored by construction.
FOREST_ZONES = [
    ("sw_lip", (4.5, 25.8, 3.0, 1.1), 2, 3, 5),
    ("nw_base", (9.0, 15.0, 1.7, 1.0), 1, 2, 3),
    ("sw_field", (12.5, 29.0, 3.8, 2.6), 3, 6, 9),
    ("nw_islands", (13.0, 4.3, 2.6, 1.3), 2, 5, 7),
    ("north_headland", (23.5, 3.0, 4.0, 1.5), 3, 5, 8),
    ("natural_plateau", (15.0, 16.0, 2.8, 3.6), 3, 5, 8),
    ("pond_west", (20.0, 30.0, 3.2, 2.6), 3, 6, 10),
    ("peninsula", (19.5, 36.0, 4.0, 1.6), 2, 6, 9),
]
FOREST_ZONES_RECT = {}  # unused, kept for the natural-plateau test below


def in_rect(x, y, rect):
    x0, x1, y0, y1 = rect
    return x0 <= x <= x1 and y0 <= y <= y1


class Terrain:
    """Terrain graph with the same movement rules as common.neighbors, built once."""

    def __init__(self, grid, stairs):
        self.grid = grid
        self.H, self.W = len(grid), len(grid[0])
        self.walk = common.walkable_grid(grid, stairs)
        self.tops = {}
        self.stair_cells = set()
        for s in stairs:
            c = common.stair_cells(s)
            self.tops[c["top"]] = c
            self.stair_cells |= set(c.values())
        self.adj = {}
        for y in range(self.H):
            for x in range(self.W):
                if self.walk[y][x]:
                    self.adj[(x, y)] = self._neigh(x, y)
        self.land = set(self.adj)

    def _neigh(self, x, y):
        if (x, y) in self.tops:
            c = self.tops[(x, y)]
            return [c["bottom"], c["upper"]]
        out = []
        for dx, dy in DIRS4:
            nx, ny = x + dx, y + dy
            if not (0 <= nx < self.W and 0 <= ny < self.H) or not self.walk[ny][nx]:
                continue
            if (nx, ny) in self.tops:
                c = self.tops[(nx, ny)]
                if (x, y) in (c["bottom"], c["upper"]):
                    out.append((nx, ny))
                continue
            if self.grid[ny][nx] == self.grid[y][x]:
                out.append((nx, ny))
        return out

    def bfs(self, start, blocked):
        dist = {start: 0}
        q = deque([start])
        while q:
            c = q.popleft()
            for n in self.adj[c]:
                if n not in dist and n not in blocked:
                    dist[n] = dist[c] + 1
                    q.append(n)
        return dist


def footprint(kind, x, y):
    return common.footprint_cells({"type": kind, "x": x, "y": y})


def harvest_cells(kind, x, y):
    fp = footprint(kind, x, y)
    fps = set(fp)
    out = set()
    for fx, fy in fp:
        for dx, dy in DIRS4:
            n = (fx + dx, fy + dy)
            if n not in fps:
                out.add(n)
    if not common.OBJECT_TYPES[kind]["blocks"]:
        out.add((x, y))
    return out


def build():
    grid = common.load_heightmap(DATA)
    stairs = common.load_list(DATA, "stairs.json")
    spawns = common.load_list(DATA, "spawns.json")
    H, Wd = len(grid), len(grid[0])
    assert Wd == W, "map width changed"
    terr = Terrain(grid, stairs)
    rng = random.Random(SEED)
    spawn = {s["player"]: (s["x"], s["y"]) for s in spawns}

    # derived zone masks
    water = {(x, y) for y in range(H) for x in range(W) if grid[y][x] < 0}
    stair_near = set()
    for c in terr.stair_cells:
        for dx, dy in DIRS4 + ((0, 0),):
            stair_near.add((c[0] + dx, c[1] + dy))
    spawn_sq = set()
    for sp in spawn.values():
        for dx in range(-4, 5):
            for dy in range(-4, 5):
                spawn_sq.add((sp[0] + dx, sp[1] + dy))
    lvl2 = {(x, y) for y in range(H) for x in range(W) if grid[y][x] == 2}
    summit_near = set()
    for (x, y) in lvl2:
        for dx in range(-2, 3):
            for dy in range(-2, 3):
                summit_near.add((x + dx, y + dy))

    def mir(x):
        return W - 1 - x

    def cell_ok_physical(x, y):
        """Cell rules that do not depend on the object kind."""
        if (x, y) not in terr.land or (x, y) in terr.stair_cells or (x, y) in stair_near:
            return False
        if (x, y) in spawn_sq:
            return False
        if (x, y) in summit_near and grid[y][x] == 1:   # keep a 2-cell ring around the summit
            return False
        return True

    def authored_ok(x, y):
        return cell_ok_physical(x, y) and cell_ok_physical(mir(x), y)

    nat_zone = next(z[1] for z in FOREST_ZONES if z[0] == "natural_plateau")

    def in_nat(x, y):
        cx, cy, rx, ry = nat_zone
        return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0

    noise_rng = random.Random(SEED + 1)
    noise = {(x, y): noise_rng.uniform(-0.3, 0.3) for y in range(H) for x in range(W)}

    def in_zone(x, y, z):
        cx, cy, rx, ry = z
        return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0 + noise[(x, y)]

    def forest_ok(x, y):
        """Forest cell (left) and its mirror: physical rules, height 0 or natural plateau, keep-out rects."""
        for cx in (x, mir(x)):
            if not cell_ok_physical(cx, y):
                return False
            if grid[y][cx] == 2:
                return False
            if grid[y][cx] == 1 and not (in_nat(x, y) or in_nat(mir(x), y)):
                return False
            if any(in_rect(cx, y, r) for r in KEEP):
                return False
        return True

    # ---- state for greedy acceptance
    occupied = set()   # base cells used (both halves)
    blocked = set()    # footprint cells of accepted blockers (both halves)
    out = []
    state = {"reach": None, "cut": None}

    base_reach = terr.bfs(spawn[1], blocked)
    state["reach"] = set(base_reach)
    state["cut"] = len(terr.land - set(base_reach))

    def try_objs(objs):
        """objs: list of (type, x, y) for ONE pair/single. Accept if every rule holds."""
        nonlocal blocked
        new_blk = set(blocked)
        for t, px, py in objs:
            if (px, py) in occupied:
                return False
            for c in footprint(t, px, py):
                if c in new_blk or c not in terr.land:
                    return False
                new_blk.add(c)
        reach = set(terr.bfs(spawn[1], new_blk))
        cut = len(terr.land - new_blk - reach)
        if cut > state["cut"]:
            return False
        blockers = [(o["type"], o["x"], o["y"]) for o in out if common.OBJECT_TYPES[o["type"]]["blocks"]]
        for t, px, py in list(objs) + blockers:
            if common.OBJECT_TYPES[t]["blocks"] and not any(h in reach for h in harvest_cells(t, px, py)):
                return False
        blocked = new_blk
        state["cut"] = cut
        for t, px, py in objs:
            occupied.add((px, py))
            out.append({"type": t, "x": px, "y": py})
        return True

    def place_gold_pair(x, y, t):
        return try_objs([(t, x, y), (GOLD_MIRROR[t], mir(x), y)])

    # ---- 1. authored gold (left half, mirrored), goldmines
    for i, (x, y) in enumerate(GOLD_AUTH):
        if not authored_ok(x, y):
            raise ValueError(f"authored gold at {(x, y)} is not on valid land")
        t = GOLD_TYPES[i % 6]
        if not place_gold_pair(x, y, t):
            raise ValueError(f"authored gold at {(x, y)} cannot be placed (cut-off or harvest)")
    for (x, y) in GOLDMINES:
        if not authored_ok(x, y) or (x, y) not in lvl2 or (mir(x), y) not in lvl2:
            raise ValueError(f"goldmine at {(x, y)} is not on summit land")
        if not try_objs([("goldmine", x, y), ("goldmine", mir(x), y)]):
            raise ValueError(f"goldmine at {(x, y)} cannot be placed")

    # ---- 2. sheep (non-blocking, mirrored)
    for (x, y) in SHEEP:
        if (x, y) not in terr.land or (x, y) in terr.stair_cells:
            raise ValueError(f"sheep at {(x, y)} is not on free land")
        for px, py in ((x, y), (mir(x), y)):
            if (px, py) in occupied:
                raise ValueError(f"sheep at {(px, py)} overlaps another object")
            occupied.add((px, py))
            out.append({"type": "sheep", "x": px, "y": py})

    # ---- 3. forests: seeded blobs in the zones, accepted greedily
    def grow_grove(zone, size):
        cx, cy, rx, ry = zone
        cells = [(x, y) for y in range(int(cy - ry) - 1, int(cy + ry) + 2)
                 for x in range(int(cx - rx) - 1, int(cx + rx) + 2)
                 if (x, y) in terr.land and in_zone(x, y, zone) and forest_ok(x, y)
                 and (x, y) not in occupied]
        if not cells:
            return 0
        placed = 0
        for _ in range(60):  # restart attempts from new seeds
            seed = rng.choice(cells)
            blob = [seed]
            blob_set = {seed}
            tries = 0
            while len(blob) < size and tries < 400:
                tries += 1
                bx, by = rng.choice(blob)
                dx, dy = rng.choice(DIRS8 if rng.random() < 0.3 else DIRS4)
                nx, ny = bx + dx, by + dy
                if (nx, ny) in blob_set or not in_zone(nx, ny, zone):
                    continue
                if (nx, ny) not in terr.land or (nx, ny) in occupied or not forest_ok(nx, ny):
                    continue
                if nx > 28 or mir(nx) < 31:  # keep the centre columns 29/30 free
                    continue
                blob.append((nx, ny))
                blob_set.add((nx, ny))
            for (x, y) in blob:
                if (x, y) in occupied:
                    continue
                t = rng.choice(TREE_TYPES)
                if try_objs([(t, x, y), (TREE_MIRROR[t], mir(x), y)]):
                    placed += 1
            if placed >= size // 2:
                break
        return placed

    for name, zone, groves, lo, hi in FOREST_ZONES:
        for _ in range(groves):
            grow_grove(zone, rng.randint(lo, hi))

    out.sort(key=lambda o: (o["y"], o["x"]))
    return out, grid, terr, spawn


def report(items, terr, spawn):
    blocked = set()
    for o in items:
        if common.OBJECT_TYPES[o["type"]]["blocks"]:
            blocked |= set(footprint(o["type"], o["x"], o["y"]))
    counts = {}
    for o in items:
        fam = o["type"].rstrip("0123456789")
        counts[fam] = counts.get(fam, 0) + 1
    print("total", len(items), counts)
    for p in (1, 2):
        dist = terr.bfs(spawn[p], blocked)
        res = {12: {}, 15: {}}
        for o in items:
            fam = o["type"].rstrip("0123456789")
            if fam == "goldmine":
                fam = "gold_stone"
            steps = [dist[h] for h in harvest_cells(o["type"], o["x"], o["y"]) if h in dist]
            if not steps:
                continue
            d = min(steps)
            for lim in (12, 15):
                if d <= lim:
                    res[lim][fam] = res[lim].get(fam, 0) + 1
        print("player", p, "within 12:", res[12], "within 15:", res[15])


def main():
    items, grid, terr, spawn = build()
    common.save_list(DATA, "resources.json", items)
    report(items, terr, spawn)


if __name__ == "__main__":
    main()
