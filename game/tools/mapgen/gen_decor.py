#!/usr/bin/env python3
"""Generic decoration generator for any Highlands-style map that follows SPEC.md.

Usage (from the project root):
    python3 tools/mapgen/gen_decor.py --data DIR [--seed N] [--out FILE]

Reads DIR/heightmap.txt, stairs.json, spawns.json and resources.json (the last one is optional and is
loaded as it is at run time). Writes DIR/decor.json, or FILE when --out is given.

Output: a list of {"type", "x", "y", "dx", "dy"} where (x, y) is the base cell and dx/dy are pixel nudges.
Categories: land decor (bushes, rocks), water decor (water rocks, ducks) and clouds.

Placement is cluster based (2-5 neighbouring objects with gaps) and driven by zones: foot of cliffs,
plateau rims, coast, lake shores, rock piles beside stairs and sparse field piles gated by low-frequency
noise. Every rule from the placement contract is asserted before the file is written. Deterministic for a
given seed (default: derived from the folder name). Python 3 standard library plus common/terrain_tools.
"""
import argparse
import os
import random
import sys
import time
import zlib
from collections import Counter, deque

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import game.tools.mapgen.common as C  # noqa: E402  (shared contract, read-only)
import game.tools.mapgen.terrain_tools as T  # noqa: E402  (helper library, read-only)

OWN_DATA_DECOR = os.path.join(HERE, "data", "decor.json")  # belongs to the finished highlands map
DIRS4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
DIRS8 = tuple((dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (dx, dy) != (0, 0))
FAR = 10 ** 6

BUSHES = ["bush1", "bush2", "bush3", "bush4"]
ROCKS = ["rock1", "rock2", "rock3", "rock4"]
WATER_ROCKS = ["water_rock1", "water_rock2", "water_rock3", "water_rock4"]
CLOUDS = ["cloud1", "cloud2", "cloud3", "cloud4"]

BUSH_RATE = 0.022           # bushes per walkable cell
ROCK_RATE = 0.014           # rocks per walkable cell (stair piles included)
WATER_ROCK_COASTAL = 14     # one water rock per this many coastal water cells
DUCK_CELLS = 2500           # one duck per this many map cells
DUCK_MIN = 4
CLOUD_OPEN = 1200           # one cloud per this many open-sea cells
CLOUD_MIN, CLOUD_MAX = 6, 40
CLOUD_SEA_DIST = 6          # every cell under a cloud is water at least this far from land
SPAWN_R = 4                 # 9x9 square around each spawn is kept clear
SEP = 3                     # minimum Chebyshev distance between two clusters
GAP = 2                     # minimum Chebyshev distance between members of one cluster
NUDGE = {"bush": 8, "rock": 8, "water_rock": 6, "duck": 3, "cloud": 0}
BUSH_ZONES = [("foot", 0.34), ("rim", 0.20), ("coast", 0.20), ("field", 0.26)]
ROCK_ZONES = [("foot", 0.12), ("rim", 0.13), ("coast", 0.20), ("lake", 0.20), ("field", 0.35)]
FIELD_SHARE = 0.40          # share of open ground that is dressed by the noise field
FIELD_SPACING = {"bush": 5, "rock": 6}


def cheb(a, b):
    return max(abs(a[0] - b[0]), abs(a[1] - b[1]))


def bfs(W, H, sources, neigh):
    dist = [[FAR] * W for _ in range(H)]
    q = deque()
    for x, y in sources:
        dist[y][x] = 0
        q.append((x, y))
    while q:
        x, y = q.popleft()
        d = dist[y][x] + 1
        for dx, dy in neigh:
            nx, ny = x + dx, y + dy
            if 0 <= nx < W and 0 <= ny < H and dist[ny][nx] == FAR:
                dist[ny][nx] = d
                q.append((nx, ny))
    return dist


def split(q, a, b):
    """Splits quota q between two sides in proportion to their weights a and b."""
    if q <= 0:
        return 0, 0
    if a + b == 0:
        return q // 2, q - q // 2
    qa = round(q * a / (a + b))
    return qa, q - qa


def side_of(W, x):
    return "L" if x < W // 2 else "R"


# ---------------------------------------------------------------- map context
class Map:
    """Everything the placement rules need, derived once from the source files."""

    def __init__(self, data_dir, seed, log):
        self.grid = C.load_heightmap(data_dir)
        self.H, self.W = len(self.grid), len(self.grid[0])
        W, H, g = self.W, self.H, self.grid

        self.stairs = []
        for s in C.load_list(data_dir, "stairs.json"):
            if isinstance(s, dict) and _isint(s.get("x")) and _isint(s.get("y")) \
                    and s.get("side") in ("left", "right") and s.get("to") in range(1, C.MAX_LEVEL + 1):
                self.stairs.append(s)
        self.stair_cells = set()
        self.stair_guard = set()
        for s in self.stairs:
            c = C.stair_cells(s)
            self.stair_cells.update(c.values())
            self.stair_guard.update(c.values())
            for bx, by in (c["bottom"], c["upper"]):
                for dx, dy in DIRS4:
                    self.stair_guard.add((bx + dx, by + dy))

        self.spawns = []
        for s in C.load_list(data_dir, "spawns.json"):
            if isinstance(s, dict) and _isint(s.get("x")) and _isint(s.get("y")) and _isint(s.get("player")) \
                    and 0 <= s["x"] < W and 0 <= s["y"] < H:
                self.spawns.append((s["x"], s["y"]))
        self.spawn_block = set()
        for sx, sy in self.spawns:
            for dx in range(-SPAWN_R, SPAWN_R + 1):
                for dy in range(-SPAWN_R, SPAWN_R + 1):
                    self.spawn_block.add((sx + dx, sy + dy))

        self.res = self._load_resources(data_dir, log)
        self.res_base, self.res_block = set(), set()
        for r in self.res:
            self.res_base.add((r["x"], r["y"]))
            if C.OBJECT_TYPES[r["type"]]["blocks"]:
                for cx, cy in C.footprint_cells(r):
                    for dx, dy in DIRS8 + ((0, 0),):
                        self.res_block.add((cx + dx, cy + dy))

        self.cliff = [[C.is_cliff_cell(g, x, y) for x in range(W)] for y in range(H)]
        self.land_ok = [[g[y][x] >= 0 and not self.cliff[y][x]
                         and (x, y) not in self.stair_cells and (x, y) not in self.stair_guard
                         and (x, y) not in self.res_base and (x, y) not in self.res_block
                         and (x, y) not in self.spawn_block
                         for x in range(W)] for y in range(H)]
        self.bush_ok = [[self.land_ok[y][x] and y + 1 < H and g[y + 1][x] >= 0
                         and not self.cliff[y + 1][x] and (x, y + 1) not in self.stair_cells
                         for x in range(W)] for y in range(H)]
        self.walk_side = {"L": 0, "R": 0}
        for y in range(H):
            for x in range(W):
                if g[y][x] >= 0 and not self.cliff[y][x]:
                    self.walk_side[side_of(W, x)] += 1
        self.walk_total = sum(self.walk_side.values())

        land = [(x, y) for y in range(H) for x in range(W) if g[y][x] >= 0]
        water = [(x, y) for y in range(H) for x in range(W) if g[y][x] < 0]
        self.dist_land = bfs(W, H, land, DIRS8)        # water cells: distance to land (8-neighbour)
        self.dist_water = bfs(W, H, water, DIRS8)      # land cells: distance to water
        enclosed = self._enclosed_water(water)
        self.lake = set(enclosed)
        self.dist_lake = bfs(W, H, enclosed, DIRS8) if enclosed else [[FAR] * W for _ in range(H)]
        # low-frequency field: dressed patches and clean patches (feature size scales with the map)
        self.noise = T.value_noise(W, H, max(6, round(min(W, H) / 6)), f"decor:{seed}", octaves=2)

    def _load_resources(self, data_dir, log):
        try:
            raw = C.load_list(data_dir, "resources.json")
        except (OSError, ValueError) as e:
            log(f"  warning: resources.json unreadable ({e}); treated as empty")
            raw = []
        if not isinstance(raw, list):
            log("  warning: resources.json is not a list; treated as empty")
            raw = []
        out, skipped = [], 0
        for r in raw:
            ok = isinstance(r, dict) and r.get("type") in C.OBJECT_TYPES and _isint(r.get("x")) \
                and _isint(r.get("y")) and 0 <= r["x"] < self.W and 0 <= r["y"] < self.H
            if ok:
                out.append({"type": r["type"], "x": r["x"], "y": r["y"]})
            else:
                skipped += 1
        log(f"  resources.json: {len(out)} usable objects" + (f", {skipped} skipped" if skipped else ""))
        return out

    def _enclosed_water(self, water):
        """Water not 4-connected to the map border: the inner lakes."""
        W, H = self.W, self.H
        seen = set()
        q = deque()
        for (x, y) in water:
            if (x in (0, W - 1) or y in (0, H - 1)) and (x, y) not in seen:
                seen.add((x, y))
                q.append((x, y))
        while q:
            x, y = q.popleft()
            for dx, dy in DIRS4:
                n = (x + dx, y + dy)
                if 0 <= n[0] < W and 0 <= n[1] < H and self.grid[n[1]][n[0]] < 0 and n not in seen:
                    seen.add(n)
                    q.append(n)
        return [c for c in water if c not in seen]

    def in_map(self, x, y):
        return 0 <= x < self.W and 0 <= y < self.H


def _isint(v):
    return isinstance(v, int) and not isinstance(v, bool)


# ---------------------------------------------------------------- placement
class Generator:
    def __init__(self, m, rng, log):
        self.m, self.rng, self.log = m, rng, log
        self.occ = {}                 # land decor: cell -> cluster id
        self.wocc = {}                # water decor: cell -> cluster id
        self.items = []               # internal records, underscore keys are stripped on output
        self.usage = Counter()
        self.cid = 0
        self.cloud_cells = set()
        self.zone_n = Counter()       # (category, zone) -> objects
        self.side_n = Counter()       # (category, side) -> objects
        self.stair_piles_missing = 0
        self.zone_cache = {}

    # ---- occupancy
    @staticmethod
    def free(occ, c, spacing):
        """True if no committed object lies within Chebyshev distance < spacing of c."""
        x, y = c
        for yy in range(y - spacing + 1, y + spacing):
            for xx in range(x - spacing + 1, x + spacing):
                if (xx, yy) in occ:
                    return False
        return True

    def pick_types(self, pool, n):
        """Balances variants globally and keeps the variants inside one pile distinct where possible."""
        chosen = []
        for _ in range(n):
            avail = [t for t in pool if t not in chosen] or list(pool)
            least = min(self.usage[t] for t in avail)
            t = self.rng.choice(sorted(t for t in avail if self.usage[t] == least))
            self.usage[t] += 1
            chosen.append(t)
        return chosen

    def commit(self, occ, members, pool, cat, zone, spacing):
        types = self.pick_types(pool, len(members))
        self.cid += 1
        n = NUDGE[cat]
        for t, (x, y) in zip(types, members):
            occ[(x, y)] = self.cid
            self.items.append({
                "type": t, "x": x, "y": y,
                "dx": self.rng.randint(-n, n), "dy": self.rng.randint(-n, n),
                "_cat": cat, "_zone": zone, "_cid": self.cid, "_sp": spacing,
                "_side": side_of(self.m.W, x),
            })
        self.zone_n[(cat, zone)] += len(members)
        for x, _y in members:
            self.side_n[(cat, side_of(self.m.W, x))] += 1
        return len(members)

    def valid_in(self, arr):
        """Validator reading a 2D bool table, false outside the map."""
        W, H = self.m.W, self.m.H
        return lambda c: 0 <= c[0] < W and 0 <= c[1] < H and arr[c[1]][c[0]]

    def cluster(self, occ, anchors, valid, quota, size, pool, spacing, cat, zone, max_clusters=None):
        """Places clusters of size[0]..size[1] objects around shuffled anchors until quota is met.

        Members lie within 2 cells of their anchor, are at least GAP apart from each other and at least
        `spacing` from every committed object of another cluster. Returns the number of objects placed.
        """
        rng = self.rng
        placed = clusters = 0
        order = list(anchors)
        rng.shuffle(order)
        for a in order:
            if placed + size[0] > quota or (max_clusters is not None and clusters >= max_clusters):
                break
            if not valid(a) or not self.free(occ, a, spacing):
                continue
            want = min(rng.randint(*size), quota - placed)
            members = [a]
            ring = [(a[0] + dx, a[1] + dy) for dx in range(-2, 3) for dy in range(-2, 3) if (dx, dy) != (0, 0)]
            rng.shuffle(ring)
            for c in ring:
                if len(members) >= want:
                    break
                if not valid(c) or not self.free(occ, c, spacing):
                    continue
                if any(cheb(c, m) < GAP for m in members):
                    continue
                members.append(c)
            if len(members) < size[0]:
                continue
            placed += self.commit(occ, members, pool, cat, zone, spacing)
            clusters += 1
        return placed

    # ---- zone predicates (land)
    def zone_cells(self, cat, zone):
        """Anchor cells of a land zone, split by side. cat is 'bush' or 'rock'."""
        key = (cat, zone)
        if key in self.zone_cache:
            return self.zone_cache[key]
        m = self.m
        base = m.bush_ok if cat == "bush" else m.land_ok
        g, cliff, W, H = m.grid, m.cliff, m.W, m.H
        fieldvals = sorted(m.noise[y][x] for y in range(H) for x in range(W)
                           if base[y][x] and m.dist_water[y][x] >= 3)
        thr = fieldvals[int(len(fieldvals) * (1 - FIELD_SHARE))] if fieldvals else 1.0

        def pred(x, y):
            if zone == "foot":
                return y > 0 and cliff[y - 1][x]
            if zone == "rim":
                return g[y][x] >= 1 and any(
                    m.in_map(x + dx, y + dy) and g[y + dy][x + dx] < g[y][x] for dx, dy in DIRS4)
            if zone == "coast":
                return m.dist_water[y][x] in (1, 2)
            if zone == "lake":
                return m.dist_lake[y][x] <= 2
            if zone == "field":
                return m.dist_water[y][x] >= 3 and m.noise[y][x] >= thr
            if zone == "any":
                return True
            raise ValueError(zone)

        out = {"L": [], "R": []}
        for y in range(H):
            for x in range(W):
                if base[y][x] and pred(x, y):
                    out[side_of(W, x)].append((x, y))
        self.zone_cache[key] = out
        return out

    # ---- stages
    def stair_piles(self):
        m = self.m
        for s in m.stairs:
            bx, by = C.stair_cells(s)["bottom"]
            anchors = [(bx + dx, by + dy) for dx in range(-4, 5) for dy in range(-4, 5)
                       if abs(dx) >= 2 and abs(dy) >= 2]
            quadrant = lambda c, bx=bx, by=by: abs(c[0] - bx) >= 2 and abs(c[1] - by) >= 2
            valid = lambda c, q=quadrant: m.land_ok[c[1]][c[0]] if m.in_map(*c) and q(c) else False
            n = self.cluster(self.occ, anchors, valid, 3, (2, 3), ROCKS, SEP, "rock", "stair", max_clusters=1)
            if n == 0:
                self.stair_piles_missing += 1
        self.log(f"  stair piles: {self.zone_n[('rock', 'stair')]} rocks around {len(m.stairs)} stairs"
                 + (f" ({self.stair_piles_missing} stairs had no free spot)" if self.stair_piles_missing else ""))

    def land_zones(self, cat, zones, totals, pool, base):
        """Places land objects zone by zone (priority order), per side, then backfills each side.

        totals: {"L": n, "R": n} objects still to place on each side of the midline.
        """
        valid = self.valid_in(base)
        size = (2, 4) if cat == "rock" else (3, 5)
        placed = Counter()
        for zone, frac in zones:
            cells = self.zone_cells(cat, zone)
            spacing = FIELD_SPACING[cat] if zone == "field" else SEP
            for side in ("L", "R"):
                placed[side] += self.cluster(self.occ, cells[side], valid, round(totals[side] * frac), size,
                                             pool, spacing, cat, zone)
        # backfill: whatever a zone could not take goes to any free ground on the same side
        for side in ("L", "R"):
            short = totals[side] - placed[side]
            if short > 0:
                cells = self.zone_cells(cat, "any")
                placed[side] += self.cluster(self.occ, cells[side], valid, short, size, pool, SEP, cat, "fill")
        return placed["L"] + placed["R"]

    def water_rocks(self, target):
        m = self.m
        W, H = m.W, m.H
        coastal = [(x, y) for y in range(H) for x in range(W)
                   if m.grid[y][x] < 0 and not m.cliff[y][x] and 1 <= m.dist_land[y][x] <= 3]
        target = round(len(coastal) / WATER_ROCK_COASTAL) if target is None else target
        self.water_target = target
        by_side = {"L": [], "R": []}
        for c in coastal:
            by_side[side_of(W, c[0])].append(c)
        qL, qR = split(target, len(by_side["L"]), len(by_side["R"]))

        def valid(c):
            x, y = c
            return m.in_map(x, y) and m.grid[y][x] < 0 and not m.cliff[y][x] and 1 <= m.dist_land[y][x] <= 3 \
                and c not in self.cloud_cells

        n = 0
        for side, q in (("L", qL), ("R", qR)):
            n += self.cluster(self.wocc, by_side[side], valid, q, (2, 4), WATER_ROCKS, 4,
                              "water_rock", "coast_water")
        self.coastal_n = {"L": len(by_side["L"]), "R": len(by_side["R"])}
        return n

    def clouds(self):
        m = self.m
        W, H = m.W, m.H
        open_cells = [(x, y) for y in range(H) for x in range(W)
                      if m.grid[y][x] < 0 and m.dist_land[y][x] >= CLOUD_SEA_DIST]
        target = min(CLOUD_MAX, max(CLOUD_MIN, round(len(open_cells) / CLOUD_OPEN)))
        if target > 0 and not open_cells:
            target = 0
        # integral image of "bad" cells: a cloud base is valid when its 9x4 footprint is all far sea
        P = [[0] * (W + 1) for _ in range(H + 1)]
        for y in range(H):
            row = 0
            for x in range(W):
                row += 0 if (m.grid[y][x] < 0 and m.dist_land[y][x] >= CLOUD_SEA_DIST) else 1
                P[y + 1][x + 1] = P[y][x + 1] + row
        pools = {"L": [], "R": []}
        for y in range(3, H):
            for x in range(4, W - 4):
                bad = P[y + 1][x + 5] - P[y - 3][x + 5] - P[y + 1][x - 4] + P[y - 3][x - 4]
                if bad == 0:
                    pools[side_of(W, x)].append((x, y))
        open_side = {"L": 0, "R": 0}
        for x, y in open_cells:
            open_side[side_of(W, x)] += 1
        qL, qR = split(target, open_side["L"], open_side["R"])
        chosen = []
        for side, q in (("L", qL), ("R", qR)):
            pool = pools[side]
            got = 0
            while got < q and pool:
                sample = self.rng.sample(pool, min(len(pool), 400))
                best, bestd = None, -1
                for c in sample:
                    if any(abs(c[0] - o[0]) < 10 and abs(c[1] - o[1]) < 5 for o in chosen):
                        continue
                    d = min(((c[0] - o[0]) ** 2 + (c[1] - o[1]) ** 2 for o in chosen), default=FAR)
                    if d > bestd:
                        best, bestd = c, d
                if best is None:
                    break
                chosen.append(best)
                got += 1
            if got < q:
                # a cloud needs a 9x4 footprint of sea at least 6 from land: a small map may have no room
                self.log(f"  clouds: side {side} short by {q - got} (no room for a cloud footprint at 6 cells from land)")
        types = CLOUDS * (len(chosen) // 4 + 1)
        self.rng.shuffle(types)
        for (x, y), t in zip(chosen, types):
            for i in range(-4, 5):
                for j in range(4):
                    self.cloud_cells.add((x + i, y - j))
            self.items.append({"type": t, "x": x, "y": y, "dx": 0, "dy": 0, "_cat": "cloud", "_zone": "open_sea",
                               "_cid": -1, "_sp": 0, "_side": side_of(W, x)})
            self.side_n[("cloud", side_of(W, x))] += 1
        self.zone_n[("cloud", "open_sea")] = len(chosen)
        self.cloud_target = target
        self.open_sea_n = len(open_cells)
        return len(chosen)

    def ducks(self):
        m = self.m
        W, H = m.W, m.H
        D = max(DUCK_MIN, round(W * H / DUCK_CELLS))
        self.duck_target = D

        def water_ok(x, y):
            return m.grid[y][x] < 0 and not m.cliff[y][x] and (x, y) not in self.cloud_cells

        lake_c = [(x, y) for (x, y) in m.lake if water_ok(x, y) and m.dist_land[y][x] >= 2]
        sea_c = []
        for y in range(H):
            for x in range(W):
                if (x, y) in m.lake or not water_ok(x, y) or not (2 <= m.dist_land[y][x] <= 4):
                    continue
                sea_c.append((x, y))
        # sheltered bays: more land within 3 cells means a calmer spot; keep the better half
        def shelter(c):
            x, y = c
            return sum(1 for dx in range(-3, 4) for dy in range(-3, 4) if m.in_map(x + dx, y + dy)
                       and m.grid[y + dy][x + dx] >= 0)
        sea_c.sort(key=shelter, reverse=True)
        sea_c = sea_c[:max(1, len(sea_c) // 2)]

        q_lake = round(D * 0.5) if lake_c else 0
        n = 0
        for zone, pool, q in (("duck_lake", lake_c, q_lake), ("duck_sea", sea_c, D - q_lake)):
            by_side = {"L": [c for c in pool if side_of(W, c[0]) == "L"],
                       "R": [c for c in pool if side_of(W, c[0]) == "R"]}
            qL, qR = split(q, len(by_side["L"]), len(by_side["R"]))
            for side, qs in (("L", qL), ("R", qR)):
                n += self.cluster(self.wocc, by_side[side],
                                  lambda c: water_ok(*c) and m.dist_land[c[1]][c[0]] >= 2,
                                  qs, (1, 1), ["duck"], 8, "duck", zone)
        return n

    def run(self):
        m = self.m
        t0 = time.time()
        self.clouds()
        self.log(f"  clouds: target {self.cloud_target} from {self.open_sea_n} open-sea cells, placed "
                 f"{self.zone_n[('cloud', 'open_sea')]}")
        # ducks first: they need calm water, and the rock clusters then keep their distance from them
        self.ducks()
        self.log(f"  ducks: target {self.duck_target}, placed {self.zone_n[('duck', 'duck_lake')] + self.zone_n[('duck', 'duck_sea')]}")
        self.water_rocks(None)
        self.log(f"  water rocks: target {self.water_target}, placed {self.zone_n[('water_rock', 'coast_water')]}")

        self.stair_piles()
        # per-side budgets: the rates apply to each side's own walkable cells, stair piles count against them
        bush_side = {s: round(BUSH_RATE * m.walk_side[s]) for s in ("L", "R")}
        rock_side = {s: max(0, round(ROCK_RATE * m.walk_side[s]) - self.side_n[("rock", s)]) for s in ("L", "R")}
        self.bush_target = sum(bush_side.values())
        self.rock_target = sum(rock_side.values()) + self.zone_n[("rock", "stair")]
        bush_placed = self.land_zones("bush", BUSH_ZONES, bush_side, BUSHES, m.bush_ok)
        rock_placed = self.land_zones("rock", ROCK_ZONES, rock_side, ROCKS, m.land_ok)
        self.log(f"  land zones done in {time.time() - t0:.2f}s (bushes {bush_placed}/{self.bush_target}, "
                 f"rocks {rock_placed + self.zone_n[('rock', 'stair')]}/{self.rock_target})")
        return self.items


# ---------------------------------------------------------------- assertions
def verify(m, g):
    """Re-checks every placement rule on the generated objects. Raises AssertionError on a violation."""
    items = g.items
    m.cloud_cells = g.cloud_cells
    cells_seen = {}
    for o in items:
        t, x, y = o["type"], o["x"], o["y"]
        assert t in C.OBJECT_TYPES, f"unknown type {t}"
        assert m.in_map(x, y), f"{t} outside map at {(x, y)}"
        assert -12 <= o["dx"] <= 12 and -12 <= o["dy"] <= 12, f"nudge out of range at {(x, y)}"
        cat = C.OBJECT_TYPES[t]["category"]
        if cat == "cloud":
            continue
        assert (x, y) not in cells_seen, f"two objects on {(x, y)}"
        cells_seen[(x, y)] = t
        assert (x, y) not in m.res_base, f"{t} on a resource base {(x, y)}"
        if cat == "decor":
            assert m.land_ok[y][x], f"{t} at {(x, y)} is not valid land (water, cliff, stair, resource or spawn)"
            assert (x, y) not in m.stair_guard, f"{t} at {(x, y)} touches a stair"
            if t in BUSHES:
                assert m.bush_ok[y][x], f"{t} at {(x, y)} has no land south of it"
        elif cat == "water_decor":
            assert m.grid[y][x] == C.WATER and not m.cliff[y][x], f"{t} not on open water at {(x, y)}"
            assert (x, y) not in m.cloud_cells, f"{t} under a cloud at {(x, y)}"
            d = m.dist_land[y][x]
            if t == "duck":
                assert d >= 2, f"duck at {(x, y)} next to land"
            else:
                assert 1 <= d <= 3, f"water rock at {(x, y)} is {d} from land"
    # cluster separation, using the spacing each cluster was placed with
    by_cid = {}
    for o in items:
        if o["_cid"] > 0:
            by_cid.setdefault(o["_cid"], []).append(o)
    # land (bush/rock) and water (water rock/duck) are separate domains; inside a domain every pair of
    # objects from different clusters must be at least the placement spacing apart, same-cluster
    # members at least GAP apart
    def domain(o):
        return "land" if o["_cat"] in ("bush", "rock") else "water"

    obj = [o for o in items if o["_cid"] > 0]
    for i, a in enumerate(obj):
        for b in obj[i + 1:]:
            if domain(a) != domain(b):
                continue
            d = cheb((a["x"], a["y"]), (b["x"], b["y"]))
            if a["_cid"] == b["_cid"]:
                assert d >= GAP, f"cluster {a['_cid']}: {(a['x'], a['y'])} and {(b['x'], b['y'])} too close"
            else:
                # the cluster placed later checked itself against the earlier one with its own spacing
                later = a if a["_cid"] > b["_cid"] else b
                need = later["_sp"]
                assert d >= need, f"clusters too close: {a['type']} {(a['x'], a['y'])} / {b['type']} {(b['x'], b['y'])}"
    # clouds: footprint over far sea, no overlap with each other
    clouds = [o for o in items if o["_cat"] == "cloud"]
    for c in clouds:
        x, y = c["x"], c["y"]
        for i in range(-4, 5):
            for j in range(4):
                cx, cy = x + i, y - j
                assert m.in_map(cx, cy), f"cloud at {(x, y)} leaves the map"
                assert m.grid[cy][cx] < 0 and m.dist_land[cy][cx] >= CLOUD_SEA_DIST, \
                    f"cloud at {(x, y)} covers land or near-shore water at {(cx, cy)}"
    for i, a in enumerate(clouds):
        for b in clouds[i + 1:]:
            assert abs(a["x"] - b["x"]) >= 9 or abs(a["y"] - b["y"]) >= 4, "clouds overlap"
    # variants: a rock pile never repeats a variant unless it is bigger than the variant list
    for cid, members in by_cid.items():
        if members[0]["_cat"] in ("rock", "water_rock") and len(members) <= 4:
            types = [o["type"] for o in members]
            assert len(set(types)) == len(types), f"rock pile {cid} repeats a variant: {types}"
    # stair piles: 2-4 cells from the stair bottom
    stair_hits = 0
    for s in m.stairs:
        b = C.stair_cells(s)["bottom"]
        if any(o["_zone"] == "stair" and 2 <= cheb((o["x"], o["y"]), b) <= 4 for o in items):
            stair_hits += 1
    assert stair_hits == len(m.stairs) - g.stair_piles_missing, \
        f"stair piles: {stair_hits} placed for {len(m.stairs)} stairs ({g.stair_piles_missing} without a spot)"


def report(m, g, t_start, n_items, out_path):
    counts = Counter(o["type"] for o in g.items)
    zones = Counter()
    for (cat, zone), n in g.zone_n.items():
        zones[(cat, zone)] = n
    print("counts per type:")
    for t in BUSHES + ROCKS + WATER_ROCKS + ["duck"] + CLOUDS:
        if counts[t]:
            print(f"  {t:<12} {counts[t]}")
    print("counts per zone:")
    for (cat, zone), n in sorted(zones.items()):
        print(f"  {cat:<11} {zone:<12} {n}")
    print("budgets (target -> placed):")
    land_b = sum(v for (c, _), v in zones.items() if c == "bush")
    land_r = sum(v for (c, _), v in zones.items() if c == "rock")
    print(f"  bush        {g.bush_target} -> {land_b}  (2.2% of {m.walk_total} walkable)")
    print(f"  rock        {g.rock_target} -> {land_r}  (1.4% of walkable, stair piles included)")
    print(f"  water rock  {g.water_target} -> {zones[('water_rock', 'coast_water')]}  (1 per 14 coastal water)")
    print(f"  duck        {g.duck_target} -> {zones[('duck', 'duck_lake')] + zones[('duck', 'duck_sea')]}")
    print(f"  cloud       {g.cloud_target} -> {zones[('cloud', 'open_sea')]}  ({g.open_sea_n} open-sea cells)")
    print("left/right balance (count and density per walkable or water cell of that side):")
    area = {"bush": m.walk_side, "rock": m.walk_side, "water_rock": g.coastal_n,
            "duck": None, "cloud": None}
    for cat in ("bush", "rock", "water_rock", "duck", "cloud"):
        L, R = g.side_n[(cat, "L")], g.side_n[(cat, "R")]
        print(f"  {cat:<11} L={L:<4} R={R:<4}", end="")
        if area[cat]:
            dl = L / max(1, area[cat]["L"])
            dr = R / max(1, area[cat]["R"])
            print(f"  density L={dl:.4f} R={dr:.4f}")
        else:
            print()
    print(f"total objects {n_items}, runtime {time.time() - t_start:.2f}s, wrote {out_path}")


def check_balance(m, g):
    for cat, area in (("bush", m.walk_side), ("rock", m.walk_side), ("water_rock", g.coastal_n)):
        L, R = g.side_n[(cat, "L")], g.side_n[(cat, "R")]
        if abs(L - R) <= 2:  # small counts: a difference of one or two is rounding, not a density gap
            continue
        dl = L / max(1, area["L"])
        dr = R / max(1, area["R"])
        assert max(dl, dr) == 0 or abs(dl - dr) <= 0.15 * max(dl, dr), \
            f"{cat} left/right density differs by more than 15%: L={dl:.5f} R={dr:.5f}"


# ---------------------------------------------------------------- main
def main(argv=None):
    ap = argparse.ArgumentParser(description="Generate decor.json for a Highlands-style map.")
    ap.add_argument("--data", required=True, help="data directory with heightmap.txt, stairs.json, spawns.json")
    ap.add_argument("--seed", type=int, default=None, help="random seed (default: derived from the folder name)")
    ap.add_argument("--out", default=None, help="output file (default: DIR/decor.json)")
    args = ap.parse_args(argv)

    data_dir = os.path.abspath(args.data)
    out_path = os.path.abspath(args.out) if args.out else os.path.join(data_dir, "decor.json")
    if os.path.abspath(out_path) == os.path.abspath(OWN_DATA_DECOR):
        sys.exit("refusing to write tools/mapgen/data/decor.json: that file belongs to the finished highlands map")
    seed = args.seed if args.seed is not None else zlib.crc32(os.path.basename(data_dir.rstrip("/")).encode())

    def log(msg):
        print(msg)

    t0 = time.time()
    print(f"gen_decor: {data_dir} seed={seed}")
    m = Map(data_dir, seed, log)
    print(f"  map {m.W}x{m.H}, walkable {m.walk_total} (L {m.walk_side['L']} / R {m.walk_side['R']}), "
          f"stairs {len(m.stairs)}, spawns {len(m.spawns)}, enclosed lake cells {len(m.lake)}")
    g = Generator(m, random.Random(seed), log)
    items = g.run()
    verify(m, g)
    check_balance(m, g)

    out = []
    for o in sorted(items, key=lambda o: (o["_cat"] == "cloud", o["y"], o["x"])):
        out.append({"type": o["type"], "x": o["x"], "y": o["y"], "dx": o["dx"], "dy": o["dy"]})
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w") as f:
        import json
        json.dump(out, f, indent=1)
        f.write("\n")
    report(m, g, t0, len(out), out_path)


if __name__ == "__main__":
    main()
