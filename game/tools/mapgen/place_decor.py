#!/usr/bin/env python3
"""Generates the non-gameplay decoration list for the Highlands map.

Usage (from the project root):
  python3 tools/mapgen/place_decor.py

Reads data/heightmap.txt, stairs.json, spawns.json and resources.json (the last one may be missing or
still changing), and writes data/decor.json with categories decor, water_decor and cloud.
Fully deterministic: every random choice comes from random.Random(FIXED_SEED).
"""
import os
import random
import sys
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import game.tools.mapgen.common as common  # noqa: E402

DATA_DIR = os.path.join(HERE, "data")
FIXED_SEED = 20261114
OUT_NAME = "decor.json"

DIRS4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
DIRS8 = tuple((dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (dx, dy) != (0, 0))
FAR = 99

BUSHES = ["bush1", "bush2", "bush3", "bush4"]
ROCKS = ["rock1", "rock2", "rock3", "rock4"]
WATER_ROCKS = ["water_rock1", "water_rock2", "water_rock3", "water_rock4"]
DUCKS = ["duck"]
CLOUDS = ["cloud1", "cloud2", "cloud3", "cloud4"]

BUDGET = {"bush": (55, 80), "rock": (40, 60), "water_rock": (40, 60), "duck": (4, 6), "cloud": (6, 9)}

BASE_CLEAR_BUSH = 5    # Chebyshev radius around each spawn kept free of bushes (hard rule: 3)
BASE_CLEAR_ROCK = 4    # same for rocks
LANE = (19, 21, 8, 51)  # y0, y1, x0, x1: the centre lane between the bases stays mostly clean


def cheb(a, b):
    return max(abs(a[0] - b[0]), abs(a[1] - b[1]))


def in_lane(x, y):
    y0, y1, x0, x1 = LANE
    return y0 <= y <= y1 and x0 <= x <= x1


def side_ok(x, side):
    """Splits the map into a left half ('L') and a right half ('R') so both get equal density."""
    if side is None:
        return True
    return x <= 29 if side == "L" else x >= 30


class World:
    def __init__(self, data_dir):
        self.grid = common.load_heightmap(data_dir)
        self.H = len(self.grid)
        self.W = len(self.grid[0])
        self.stairs = common.load_list(data_dir, "stairs.json")
        self.spawns = common.load_list(data_dir, "spawns.json")
        self.resources = common.load_list(data_dir, "resources.json")
        self.walk = common.walkable_grid(self.grid, self.stairs)
        self.cliff = [[common.is_cliff_cell(self.grid, x, y) for x in range(self.W)] for y in range(self.H)]

        # stair cells, plus the cells that land decor must avoid (stair cells and 4-neighbours of the
        # bottom / upper cells; the upper cell itself is kept free so the stair stays reachable)
        self.stair_cells = set()
        self.stair_guard = set()
        for s in self.stairs:
            c = common.stair_cells(s)
            self.stair_cells.update(c.values())
            self.stair_guard.update(c.values())
            for cell in (c["bottom"], c["upper"]):
                for dx, dy in DIRS4:
                    self.stair_guard.add((cell[0] + dx, cell[1] + dy))

        cells = [(x, y) for y in range(self.H) for x in range(self.W)]
        self.land = {c for c in cells if self.grid[c[1]][c[0]] >= 0}
        self.water = set(cells) - self.land
        self.dist_land = self.bfs8(self.land)
        self.dist_water = self.bfs8(self.water)
        self.lake = self._lake()

        # cells already holding something (resources and their footprints, then decor as it is placed)
        self.occupied = set()
        for r in self.resources:
            self.occupied.add((r["x"], r["y"]))
            self.occupied.update(common.footprint_cells(r))

    def in_map(self, x, y):
        return 0 <= x < self.W and 0 <= y < self.H

    def bfs8(self, sources):
        dist = {}
        q = deque()
        for c in sources:
            dist[c] = 0
            q.append(c)
        while q:
            x, y = q.popleft()
            for dx, dy in DIRS8:
                n = (x + dx, y + dy)
                if self.in_map(*n) and n not in dist:
                    dist[n] = dist[(x, y)] + 1
                    q.append(n)
        return dist

    def _lake(self):
        """Water not 4-connected to the map border: the two enclosed lakes."""
        seen = set()
        q = deque()
        for (x, y) in self.water:
            if x in (0, self.W - 1) or y in (0, self.H - 1):
                seen.add((x, y))
                q.append((x, y))
        while q:
            x, y = q.popleft()
            for dx, dy in DIRS4:
                n = (x + dx, y + dy)
                if n in self.water and n not in seen:
                    seen.add(n)
                    q.append(n)
        return self.water - seen

    def spawn_gap(self, x, y):
        return min((cheb((x, y), (s["x"], s["y"])) for s in self.spawns), default=FAR)

    def can_add(self, c):
        """Free cell with no occupied 8-neighbour: keeps one empty cell between groups."""
        if c in self.occupied:
            return False
        x, y = c
        return not any((x + dx, y + dy) in self.occupied for dx, dy in DIRS8)

    def free_radius(self, c, r):
        x, y = c
        return not any((x + dx, y + dy) in self.occupied
                       for dx in range(-r, r + 1) for dy in range(-r, r + 1))

    def land_base(self, x, y, clear):
        """Common land rule for decor: walkable, not a stair, away from spawns, not occupied."""
        if not self.in_map(x, y):
            return False
        if not self.walk[y][x] or self.grid[y][x] < 0:
            return False
        if (x, y) in self.stair_guard:
            return False
        if self.spawn_gap(x, y) <= clear:
            return False
        return True

    def grow(self, anchor, size, pred, rng):
        """Grows a loose group from anchor, one 8-adjacent cell at a time, cells must pass pred."""
        group = [anchor]
        for _ in range(size * 6):
            if len(group) >= size:
                break
            frontier = sorted({(gx + dx, gy + dy) for gx, gy in group for dx, dy in DIRS8} - set(group))
            rng.shuffle(frontier)
            for c in frontier:
                if pred(*c) and self.can_add(c):
                    group.append(c)
                    break
            else:
                break
        return group


def pick_type(types, usage, rng, avoid):
    pool = [t for t in types if t not in avoid] or list(types)
    least = min(usage[t] for t in pool)
    return rng.choice(sorted(t for t in pool if usage[t] == least))


def commit(world, cells, types, rng, usage, out, nudge):
    """Turns a group of cells into objects. Variants are balanced globally and differ inside a group."""
    chosen = []
    for (x, y) in cells:
        avoid = chosen if len(chosen) < len(types) else ()
        t = pick_type(types, usage, rng, avoid)
        usage[t] += 1
        chosen.append(t)
        out.append({"type": t, "x": x, "y": y,
                    "dx": rng.randint(-nudge, nudge), "dy": rng.randint(-nudge, nudge)})
        world.occupied.add((x, y))


def batch(world, rng, usage, out, pred, types, count, size, min_sep=0, nudge=8):
    """Places up to `count` groups whose anchors pass pred, spaced at least min_sep apart."""
    cells = [(x, y) for y in range(world.H) for x in range(world.W) if pred(x, y)]
    rng.shuffle(cells)
    anchors = []
    for a in cells:
        if len(anchors) >= count:
            break
        if any(cheb(a, b) < min_sep for b in anchors):
            continue
        if not world.can_add(a):
            continue
        group = world.grow(a, rng.randint(*size), pred, rng)
        if len(group) < size[0]:
            continue
        commit(world, group, types, rng, usage, out, nudge)
        anchors.append(a)
    return len(anchors)


# ---------------------------------------------------------------- predicates
def bush_pred(world, zone, side):
    def pred(x, y):
        if not world.in_map(x, y) or not side_ok(x, side) or in_lane(x, y):
            return False
        if not zone(world, x, y) or not world.land_base(x, y, BASE_CLEAR_BUSH):
            return False
        # the sprite hangs 35 px below its base cell: the cell south must be land, not a cliff face
        if not world.in_map(x, y + 1):
            return False
        if world.grid[y + 1][x] < 0 or world.cliff[y + 1][x] or (x, y + 1) in world.stair_cells:
            return False
        return True
    return pred


def rock_pred(world, zone, side, lane_ok=False):
    def pred(x, y):
        if not world.in_map(x, y) or not side_ok(x, side):
            return False
        if not lane_ok and in_lane(x, y):
            return False
        return zone(world, x, y) and world.land_base(x, y, BASE_CLEAR_ROCK)
    return pred


def water_pred(world, zone, side):
    def pred(x, y):
        if not world.in_map(x, y) or not side_ok(x, side):
            return False
        if (x, y) not in world.water or world.cliff[y][x]:
            return False
        return zone(world, x, y)
    return pred


def z_foot(w, x, y):
    """Lowest-level cell directly south of a cliff face: the first walkable row below a plateau."""
    return w.grid[y][x] == 0 and w.in_map(x, y - 1) and w.cliff[y - 1][x]


def z_rim(w, x, y):
    """Top edge of a plateau: the cell north of it is lower."""
    g = w.grid[y][x]
    return g >= 1 and w.in_map(x, y - 1) and w.grid[y - 1][x] < g


def z_coast(w, x, y):
    return w.grid[y][x] == 0 and w.dist_water.get((x, y), FAR) in (1, 2)


def z_field(w, x, y):
    return w.grid[y][x] == 0 and w.dist_water.get((x, y), FAR) >= 3


def z_lake_shore(w, x, y):
    return any((x + dx, y + dy) in w.lake for dx, dy in DIRS8)


def z_stair_approach(stair_bottom):
    def z(w, x, y):
        return w.grid[y][x] == 0 and 2 <= cheb((x, y), stair_bottom) <= 3
    return z


def z_sea_water(w, x, y):
    return (x, y) not in w.lake and 1 <= w.dist_land.get((x, y), FAR) <= 3


def z_lake_water(w, x, y):
    return (x, y) in w.lake and w.dist_land.get((x, y), FAR) >= 1


def z_duck_sea(w, x, y):
    return (x, y) not in w.lake and 2 <= w.dist_land.get((x, y), FAR) <= 3 and w.free_radius((x, y), 2)


def z_duck_lake(w, x, y):
    return (x, y) in w.lake and w.dist_land.get((x, y), FAR) >= 2 and w.free_radius((x, y), 2)


# ---------------------------------------------------------------- clouds
def place_clouds(world, rng):
    """Cloud sprites (9x4 cells, drawn up and to the sides of their base) over open sea only."""
    cands = {"NW": [], "NE": [], "SW": [], "SE": []}
    for y in range(world.H):
        for x in range(world.W):
            inside = [(x + i, y - j) for i in range(-4, 5) for j in range(4) if world.in_map(x + i, y - j)]
            if len(inside) < 18:  # at least half of the sprite must be on the map
                continue
            if all(world.grid[cy][cx] == -1 for cx, cy in inside):
                q = ("N" if y < world.H / 2 else "S") + ("W" if x < world.W / 2 else "E")
                cands[q].append((x, y))
    chosen = []
    for q in ("NW", "NE", "SW", "SE"):
        pool = sorted(cands[q])
        rng.shuffle(pool)
        got = 0
        for (x, y) in pool:
            if got >= 2:
                break
            # sprites are 9 cells wide and 4 tall: skip anything that would overlap a chosen one
            if all(abs(x - cx) >= 9 or abs(y - cy) >= 4 for cx, cy in chosen):
                chosen.append((x, y))
                got += 1
    return chosen


# ---------------------------------------------------------------- generation
def generate(world, rng):
    out = []
    usage = {t: 0 for t in BUSHES + ROCKS + WATER_ROCKS + DUCKS}

    # 1. rock piles beside each stair approach (one per stair, on flat ground, 2-3 cells away)
    for s in world.stairs:
        bottom = common.stair_cells(s)["bottom"]
        batch(world, rng, usage, out, rock_pred(world, z_stair_approach(bottom), None, lane_ok=True),
              ROCKS, count=1, size=(2, 3), nudge=6)

    # 2. a rock pile on the shore of each lake
    for side in ("L", "R"):
        batch(world, rng, usage, out, rock_pred(world, z_lake_shore, side), ROCKS, count=1, size=(2, 3), nudge=6)

    # 3. bush groups: foot of cliffs, plateau rims, coast, open field; split evenly between the halves
    plan = [(z_foot, 4, (3, 4), 3), (z_rim, 2, (3, 4), 4), (z_coast, 5, (3, 5), 4), (z_field, 2, (2, 3), 6)]
    for side in ("L", "R"):
        for zone, count, size, sep in plan:
            batch(world, rng, usage, out, bush_pred(world, zone, side), BUSHES,
                  count=count, size=size, min_sep=sep, nudge=8)

    # 4. loose rocks on the coast and in the open field, a few small piles
    for side in ("L", "R"):
        batch(world, rng, usage, out, rock_pred(world, z_coast, side), ROCKS, count=2, size=(2, 3), min_sep=8, nudge=8)
        batch(world, rng, usage, out, rock_pred(world, z_field, side), ROCKS, count=2, size=(2, 3), min_sep=10, nudge=8)

    # 5. water rocks: a few larger clusters around the island and in bays (1-3 cells off the shore)
    for side in ("L", "R"):
        batch(world, rng, usage, out, water_pred(world, z_sea_water, side), WATER_ROCKS,
              count=5, size=(4, 5), min_sep=10, nudge=6)
    # 6. lake ducks sit in the calm interior of each lake, then one or two rocks per lake
    for side in ("L", "R"):
        batch(world, rng, usage, out, water_pred(world, z_duck_lake, side), DUCKS, count=1, size=(1, 1), nudge=0)
    for side in ("L", "R"):
        batch(world, rng, usage, out, water_pred(world, z_lake_water, side), WATER_ROCKS,
              count=1, size=(1, 2), nudge=6)
    # 7. sea ducks in quiet water a couple of cells off the coast, away from the water rocks
    for side in ("L", "R"):
        batch(world, rng, usage, out, water_pred(world, z_duck_sea, side), DUCKS, count=2, size=(1, 1), min_sep=8, nudge=0)

    return out


def verify(world, items, clouds):
    """Rule checks from the placement contract. Raises AssertionError on violation."""
    blocked = set()
    for r in world.resources:
        blocked.add((r["x"], r["y"]))
        blocked.update(common.footprint_cells(r))
    seen = set()
    for o in items:
        t, x, y = o["type"], o["x"], o["y"]
        cat = common.OBJECT_TYPES[t]["category"]
        assert world.in_map(x, y), f"{t} outside map at {(x, y)}"
        assert -20 <= o["dx"] <= 20 and -20 <= o["dy"] <= 20, f"nudge out of range for {t} at {(x, y)}"
        assert (x, y) not in seen, f"two objects on {(x, y)}"
        assert (x, y) not in blocked, f"{t} on resource cell {(x, y)}"
        seen.add((x, y))
        if cat == "decor":
            assert world.walk[y][x] and world.grid[y][x] >= 0, f"{t} on non-walkable cell {(x, y)}"
            assert (x, y) not in world.stair_guard, f"{t} on/next to a stair at {(x, y)}"
            assert world.spawn_gap(x, y) > 3, f"{t} inside a spawn 7x7 at {(x, y)}"
        elif cat == "water_decor":
            assert world.grid[y][x] == common.WATER and not world.cliff[y][x], f"{t} not on open water {(x, y)}"
            d = world.dist_land.get((x, y), FAR)
            if t == "duck":
                assert d >= 2, f"duck next to land at {(x, y)}"
            else:
                assert 1 <= d <= 3, f"{t} at distance {d} from land at {(x, y)}"
        else:
            raise AssertionError(f"unexpected category {cat} for {t}")

    for c in clouds:
        x, y = c["x"], c["y"]
        assert world.in_map(x, y), f"cloud base outside map at {(x, y)}"
        inside = [(x + i, y - j) for i in range(-4, 5) for j in range(4) if world.in_map(x + i, y - j)]
        assert len(inside) >= 18, f"cloud at {(x, y)} mostly off the map"
        assert all(world.grid[cy][cx] == -1 for cx, cy in inside), f"cloud at {(x, y)} covers land"

    counts = count_by_category(items, clouds)
    for key, (lo, hi) in BUDGET.items():
        assert lo <= counts[key] <= hi, f"{key} count {counts[key]} outside {lo}..{hi}"
    for group in (BUSHES, ROCKS, WATER_ROCKS):
        per = [sum(1 for o in items if o["type"] == t) for t in group]
        assert min(per) >= 1, f"a variant is unused: {dict(zip(group, per))}"
        assert max(per) - min(per) <= 4, f"variants unbalanced: {dict(zip(group, per))}"


def count_by_category(items, clouds):
    return {
        "bush": sum(1 for o in items if o["type"] in BUSHES),
        "rock": sum(1 for o in items if o["type"] in ROCKS),
        "water_rock": sum(1 for o in items if o["type"] in WATER_ROCKS),
        "duck": sum(1 for o in items if o["type"] == "duck"),
        "cloud": len(clouds),
    }


def main():
    world = World(DATA_DIR)
    rng = random.Random(FIXED_SEED)
    items = generate(world, rng)
    clouds = [{"type": CLOUDS[i % len(CLOUDS)], "x": x, "y": y}
              for i, (x, y) in enumerate(place_clouds(world, rng))]

    verify(world, items, clouds)
    everything = items + clouds
    common.save_list(DATA_DIR, OUT_NAME, everything)

    print(f"wrote {os.path.join(DATA_DIR, OUT_NAME)}")
    counts = count_by_category(items, clouds)
    for t in BUSHES + ROCKS + WATER_ROCKS + DUCKS + CLOUDS:
        print(f"  {t:<12} {sum(1 for o in everything if o['type'] == t)}")
    for k, v in counts.items():
        print(f"  [{k}] {v} (budget {BUDGET[k][0]}..{BUDGET[k][1]})")
    # informational only: how much of the land decor is a mirror image of other land decor
    land = {(o["x"], o["y"]) for o in items if common.OBJECT_TYPES[o["type"]]["category"] == "decor"}
    mirrored = sum(1 for x, y in land if (world.W - 1 - x, y) in land)
    print(f"  mirror overlap: {mirrored}/{len(land)} land decor cells have a mirrored twin")


if __name__ == "__main__":
    main()
