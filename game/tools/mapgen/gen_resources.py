#!/usr/bin/env python3
"""Generic, data-driven resource and economy generator for the 1v1 RTS map pipeline.

Usage (from the project root):
    python3 tools/mapgen/gen_resources.py --data DIR [--seed N] [--out FILE]

Reads DIR/heightmap.txt, stairs.json and spawns.json (decor.json, if present, only keeps base cells
free). Writes DIR/resources.json, or FILE with --out. Deterministic for a given seed (default: a CRC of
the folder name).

Method. Every decision is made on the left half (x < W/2) and each object is mirrored to (W-1-x, y)
with the same family, so the map is fair by construction.
  1. Protected network: BFS routes spawn-to-spawn, spawn-to-stair and across each plateau between
     its stairs, dilated by 2; radius 6 around spawns; radius 2 around stairs. Blockers never stand there.
  2. Starting economy per player: 5 gold stones at walking distance 8-13, a grove of 16+ trees whose
     nearest tree is 9-13 steps away, a sheep flock of 5 at 5-9 steps.
  3. Plateau prizes: level-1 plateaus get gold clusters (about 1 per 600 cells, max 6); level-2
     components get goldmines (area >= 150) and gold.
  4. Contested lowland prizes along the spawn-to-spawn route, 45-60 steps apart, just outside the band.
  5. Open-grass sheep flocks, about one per 1500 walkable cells.
  6. Forests: a value-noise field (coast and rim boosted, bases suppressed) picks zones; zones are
     split when large, filled at 40-60% with trees, and dropped when under 6 trees. Calibrated so
     trees are 3.7-4.9% of walkable cells.
  7. Integrity: one flood fill from spawn 1 (same movement rules as validate.py). Blocker pairs next
     to cut-off walkable cells, and resources with no reachable harvest cell, are removed until none
     remain.
"""
import argparse
import json
import os
import random
import sys
import time
import zlib
from collections import Counter, defaultdict, deque

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import game.tools.mapgen.common as C  # noqa: E402  (shared contract, read-only)
import game.tools.mapgen.terrain_tools as T  # noqa: E402  (helper library, read-only)

DIRS4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
DIRS8 = tuple((dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (dx, dy) != (0, 0))
TREE_TYPES = ["tree1", "tree2", "tree3", "tree4"]
GOLD_TYPES = ["gold_stone%d" % i for i in range(1, 7)]

ROUTE_PROT = 2       # dilation of the route network
SPAWN_PROT = 6       # Chebyshev radius around each spawn that stays free of blockers
STAIR_PROT = 2       # Chebyshev radius around each stair cell
TREE_TARGET = 0.043  # trees / walkable cells, aim
TREE_RANGE = (0.037, 0.049)

ZONE_GROVE = 0       # forests are numbered 1, 2, ...
ZONE_PRIZE = -1
ZONE_CONTESTED = -2
ZONE_SHEEP_START = -3
ZONE_SHEEP_CONTESTED = -4
ZONE_SHEEP_FIELD = -5


def _is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def _valid_xy(o):
    return isinstance(o, dict) and _is_int(o.get("x")) and _is_int(o.get("y"))


class Gen:
    def __init__(self, data_dir, seed):
        self.dir = data_dir
        self.seed = seed
        self.rng = random.Random(seed)
        try:
            self.grid = C.load_heightmap(data_dir)
        except (OSError, ValueError) as e:
            raise SystemExit(f"cannot read heightmap: {e}")
        self.H = len(self.grid)
        self.W = len(self.grid[0])
        self.N = self.W * self.H
        self.LEFT_MAX = self.W // 2 - 1
        self.h = [self.grid[y][x] for y in range(self.H) for x in range(self.W)]
        self.stairs = [s for s in C.load_list(data_dir, "stairs.json") if _valid_xy(s)]
        self.spawn = {}
        for s in C.load_list(data_dir, "spawns.json"):
            if _valid_xy(s) and _is_int(s.get("player")):
                self.spawn[s["player"]] = (s["x"], s["y"])
        if len(self.spawn) not in C.PLAYER_COUNTS or sorted(self.spawn) != list(range(1, len(self.spawn) + 1)):
            raise SystemExit("spawns.json must define players 1..n, n in " + str(C.PLAYER_COUNTS))
        # Resources are placed on the left half and mirrored, so every spawn of the left half gets its
        # own starting economy; spawn_L / spawn_R are the first left spawn and its mirror twin.
        self.LEFT_MAX = self.W // 2 - 1
        self.left_spawns = sorted((sp for sp in self.spawn.values() if sp[0] <= self.LEFT_MAX),
                                  key=lambda sp: (sp[1], sp[0]))
        if not self.left_spawns:
            raise SystemExit("spawns.json has no spawn on the left half")
        self.spawn_L = self.left_spawns[0]
        self.spawn_R = (self.W - 1 - self.spawn_L[0], self.spawn_L[1])
        if self.spawn_R not in self.spawn.values():
            raise SystemExit(f"no spawn at {self.spawn_R}, the mirror of {self.spawn_L}")
        self.decor = [o for o in C.load_list(data_dir, "decor.json") if _valid_xy(o)]
        self.groups = []
        self.occ = bytearray(self.N)
        self.stats = Counter()
        self.mir = [(i // self.W) * self.W + (self.W - 1 - i % self.W) for i in range(self.N)]

    # ------------------------------------------------------------ geometry helpers
    def idx(self, x, y):
        return y * self.W + x

    def inside(self, x, y):
        return 0 <= x < self.W and 0 <= y < self.H

    def xy(self, i):
        return i % self.W, i // self.W

    # ------------------------------------------------------------ terrain
    def build_terrain(self):
        W, N = self.W, self.N
        walk_grid = C.walkable_grid(self.grid, self.stairs)
        land_grid = C.walkable_grid(self.grid, [])
        self.walk = bytearray(N)
        self.land = bytearray(N)
        for y in range(self.H):
            for x in range(W):
                i = y * W + x
                self.walk[i] = 1 if walk_grid[y][x] else 0
                self.land[i] = 1 if land_grid[y][x] else 0
        self.walk_total = sum(self.walk)
        self.stair_all = bytearray(N)
        self.stair_adj = bytearray(N)
        tops = {}
        for s in self.stairs:
            c = C.stair_cells(s)
            if not all(self.inside(*c[k]) for k in ("top", "bottom", "upper")):
                continue
            for k in ("top", "bottom", "upper"):
                self.stair_all[self.idx(*c[k])] = 1
            for k in ("bottom", "upper"):
                bx, by = c[k]
                for dx, dy in DIRS4:
                    if self.inside(bx + dx, by + dy):
                        self.stair_adj[self.idx(bx + dx, by + dy)] = 1
            tops[self.idx(*c["top"])] = (self.idx(*c["bottom"]), self.idx(*c["upper"]))
        self.tops = tops
        # movement graph with the same rules as common.neighbors / validate.Nav
        adj = [[] for _ in range(N)]
        h = self.h
        for i in range(N):
            if not self.walk[i]:
                continue
            if i in tops:
                adj[i] = [j for j in tops[i] if self.walk[j]]
                continue
            x, y = i % W, i // W
            out = adj[i]
            for dx, dy in DIRS4:
                nx, ny = x + dx, y + dy
                if not self.inside(nx, ny):
                    continue
                j = ny * W + nx
                if not self.walk[j]:
                    continue
                if j in tops:
                    if i in tops[j]:
                        out.append(j)
                    continue
                if h[j] == h[i]:
                    out.append(j)
        self.adj = adj

    def bfs(self, src, blocked=None):
        """(dist, parent) over the movement graph; blocked is a bytearray or None."""
        dist = [-1] * self.N
        parent = [-1] * self.N
        if not self.walk[src] or (blocked is not None and blocked[src]):
            return dist, parent
        dist[src] = 0
        q = [src]
        k = 0
        adj = self.adj
        while k < len(q):
            c = q[k]
            k += 1
            d = dist[c] + 1
            for n in adj[c]:
                if dist[n] < 0 and (blocked is None or not blocked[n]):
                    dist[n] = d
                    parent[n] = c
                    q.append(n)
        return dist, parent

    @staticmethod
    def path_to(parent, dist, t):
        """Cells from t back to the BFS source (inclusive); [] if t is unreachable."""
        if dist[t] < 0:
            return []
        out = []
        c = t
        while c != -1:
            out.append(c)
            c = parent[c]
        return out

    def cheb_dist(self, sources, limit):
        """Chebyshev (8-neighbour) distance from the source set, -1 beyond limit."""
        W, H = self.W, self.H
        dist = [-1] * self.N
        q = list(sources)
        for s in q:
            dist[s] = 0
        k = 0
        while k < len(q):
            c = q[k]
            k += 1
            d = dist[c]
            if d >= limit:
                continue
            x, y = c % W, c // W
            for dx, dy in DIRS8:
                nx, ny = x + dx, y + dy
                if 0 <= nx < W and 0 <= ny < H:
                    j = ny * W + nx
                    if dist[j] < 0:
                        dist[j] = d + 1
                        q.append(j)
        return dist

    # ------------------------------------------------------------ protected network
    def build_protected(self):
        W, H, N = self.W, self.H, self.N
        sL = self.idx(*self.spawn_L)
        sR = self.idx(*self.spawn_R)
        dist0, par0 = self.bfs(sL)
        self.dist0 = dist0
        route = bytearray(N)
        main = self.path_to(par0, dist0, sR)
        main.reverse()                       # sL -> sR
        self.main = main
        for c in main:
            route[c] = 1
        # more players: protect the roads from the first base to the other bases too, and contest the
        # road from every other left base to its mirror twin
        self.mains = [main]
        for sp in sorted(self.spawn.values()):
            t = self.idx(*sp)
            if t in (sL, sR):
                continue
            for c in self.path_to(par0, dist0, t):
                route[c] = 1
        for sp in self.left_spawns[1:]:
            d, par = self.bfs(self.idx(*sp))
            road = self.path_to(par, d, self.idx(self.W - 1 - sp[0], sp[1]))
            road.reverse()
            for c in road:
                route[c] = 1
            self.mains.append(road)
        uppers_all = []
        for s in self.stairs:
            c = C.stair_cells(s)
            for k in ("bottom", "upper"):
                if self.inside(*c[k]):
                    t = self.idx(*c[k])
                    for p in self.path_to(par0, dist0, t):
                        route[p] = 1
            if self.inside(*c["upper"]):
                uppers_all.append(self.idx(*c["upper"]))
        # routes between the stairs of each plateau component
        comps = T.plateau_components(self.grid, 1)
        comp_of = {}
        for ci, comp in enumerate(comps):
            for (x, y) in comp:
                comp_of[self.idx(x, y)] = ci
        by_comp = defaultdict(set)
        for u in uppers_all:
            if u in comp_of:
                by_comp[comp_of[u]].add(u)
        for ci in sorted(by_comp):
            us = sorted(by_comp[ci])
            if len(us) < 2:
                continue
            d, p = self.bfs(us[0])
            for u in us[1:]:
                for c in self.path_to(p, d, u):
                    route[c] = 1
        # symmetric closure of the route
        for i in range(N):
            if route[i]:
                route[self.mir[i]] = 1
        prot = bytearray(N)

        def square(x, y, r):
            for dy in range(-r, r + 1):
                ny = y + dy
                if ny < 0 or ny >= H:
                    continue
                for dx in range(-r, r + 1):
                    nx = x + dx
                    if 0 <= nx < W:
                        prot[ny * W + nx] = 1

        for i in range(N):
            if route[i]:
                square(i % W, i // W, ROUTE_PROT)
        for sp in self.spawn.values():
            square(sp[0], sp[1], SPAWN_PROT)
        for s in self.stairs:
            c = C.stair_cells(s)
            for k in ("top", "bottom", "upper"):
                if self.inside(*c[k]):
                    square(c[k][0], c[k][1], STAIR_PROT)
        for i in range(N):
            if prot[i]:
                prot[self.mir[i]] = 1
        self.prot = prot
        self.route = route
        self.dprot = self.cheb_dist([i for i in range(N) if prot[i]], 6)

    # ------------------------------------------------------------ masks
    def build_masks(self):
        W, H, N, h = self.W, self.H, self.N, self.h
        okS = bytearray(N)   # sheep may stand here (ignores the protected band)
        okB = bytearray(N)   # blockers may stand here
        for i in range(N):
            m = self.mir[i]
            base = (self.land[i] and self.land[m] and not self.stair_all[i] and not self.stair_all[m]
                    and not self.stair_adj[i] and not self.stair_adj[m] and h[i] == h[m])
            if base:
                okS[i] = 1
                if not self.prot[i] and not self.prot[m]:
                    okB[i] = 1
        self.okS = okS
        self.okB = okB
        open8 = bytearray(N)
        for i in range(N):
            if not okS[i] or self.prot[i] or h[i] != 0:
                continue
            x, y = i % W, i // W
            good = True
            for dx, dy in DIRS8:
                nx, ny = x + dx, y + dy
                if not self.inside(nx, ny) or not self.land[ny * W + nx]:
                    good = False
                    break
            if good:
                open8[i] = 1
        self.open8 = open8
        water = [i for i in range(N) if h[i] == -1]
        rim = []
        for i in range(N):
            if h[i] < 0:
                continue
            x, y = i % W, i // W
            for dx, dy in DIRS4:
                nx, ny = x + dx, y + dy
                if self.inside(nx, ny) and 0 <= h[ny * W + nx] != h[i]:
                    rim.append(i)
                    break
        self.coast = self.cheb_dist(water, 3)
        self.rim = self.cheb_dist(rim, 2)

    # ------------------------------------------------------------ occupancy and groups
    def rebuild_occ(self):
        occ = bytearray(self.N)
        blk = bytearray(self.N)
        for g in self.groups:
            for side in g["sides"]:
                for c in side:
                    occ[c] = 1
                    if g["blocks"]:
                        blk[c] = 1
        for o in self.decor:
            i = self.idx(o["x"], o["y"])
            if self.inside(o["x"], o["y"]):
                occ[i] = 1
                occ[self.mir[i]] = 1
        self.occ = occ
        self.blk = blk

    def local_ok(self, new):
        """True if, for every cluster of new blocking cells (cells within Chebyshev 2 are one
        cluster), the free cells bordering it stay connected inside a small window around it.
        A cheap local guard against chokepoints; the integrity pass is the global guard."""
        new = list(new)
        clusters = []
        for c in new:
            cx, cy = c % self.W, c // self.W
            near = [k for k, cl in enumerate(clusters)
                    if any(max(abs(cx - d % self.W), abs(cy - d // self.W)) <= 2 for d in cl)]
            merged = [c]
            for k in reversed(near):
                merged += clusters.pop(k)
            clusters.append(merged)
        newall = set(new)
        for cl in clusters:
            if not self._local_cluster_ok(cl, newall):
                return False
        return True

    def _local_cluster_ok(self, cluster, newall):
        W, H = self.W, self.H
        bnd = set()
        quick = True
        for c in cluster:
            x, y = c % W, c // W
            for dx, dy in DIRS8:
                nx, ny = x + dx, y + dy
                if not self.inside(nx, ny):
                    quick = False
                    continue
                j = ny * W + nx
                if j in newall:
                    continue
                if not self.land[j] or self.blk[j] or self.h[j] != self.h[c]:
                    quick = False     # different height: not movement-adjacent, so check for real
                    continue
                if dx == 0 or dy == 0:
                    bnd.add(j)
        if quick or len(bnd) <= 1:
            return True
        xs = [c % W for c in cluster]
        ys = [c // W for c in cluster]
        x0, x1 = max(0, min(xs) - 3), min(W - 1, max(xs) + 3)
        y0, y1 = max(0, min(ys) - 3), min(H - 1, max(ys) + 3)

        def reach(block_new):
            start = next(iter(bnd))
            seen = {start}
            stack = [start]
            while stack:
                c = stack.pop()
                for n in self.adj[c]:
                    if n in seen or self.blk[n] or (block_new and n in newall):
                        continue
                    nx, ny = n % W, n // W
                    if not (x0 <= nx <= x1 and y0 <= ny <= y1):
                        continue
                    seen.add(n)
                    stack.append(n)
            return seen

        before = reach(False)
        if not all(b in before for b in bnd):
            return True    # already split before this placement; not caused by it
        after = reach(True)
        return all(b in after for b in bnd)

    def fp_cells(self, fam, x, y):
        """Footprint cells of a left-half object plus its mirror (both sides)."""
        offs = (-1, 0, 1) if fam == "mine" else (0,)
        mx = self.W - 1 - x
        return [self.idx(x + d, y) for d in offs] + [self.idx(mx - d, y) for d in offs]

    def harvest_ok(self, new):
        """True if, after adding the blocking cells `new`, every new blocker keeps a free
        (walkable, not blocked) 4-neighbour, and so does every blocker it touches. Keeps every
        resource harvestable, so the integrity pass has little to remove."""
        W, H = self.W, self.H
        new = set(new)

        def free(j):
            return j not in new and self.land[j] and not self.blk[j]

        for c in new:
            x, y = c % W, c // W
            if not any(self.inside(x + dx, y + dy) and free((y + dy) * W + x + dx) for dx, dy in DIRS4):
                return False
        for c in new:
            x, y = c % W, c // W
            for dx, dy in DIRS4:
                nx, ny = x + dx, y + dy
                if not self.inside(nx, ny):
                    continue
                j = ny * W + nx
                if j in new or not self.blk[j]:
                    continue
                jx, jy = nx, ny
                if not any(self.inside(jx + ex, jy + ey) and free((jy + ey) * W + jx + ex)
                           for ex, ey in DIRS4):
                    return False
        return True

    def truncate(self, mark):
        del self.groups[mark:]
        self.rebuild_occ()

    def fits(self, fam, x, y, prot_ok=False):
        """Can a (left-half) base cell of family fam be used, with its mirror?"""
        W, H = self.W, self.H
        if x < 0 or x > self.LEFT_MAX or y < 0 or y >= H:
            return False
        i = y * W + x
        if self.occ[i]:
            return False
        if fam == "sheep":
            return bool(self.okS[i]) and (prot_ok or not self.prot[i])
        if not self.okB[i]:
            return False
        if fam == "mine":
            if x < 1 or x + 1 > self.LEFT_MAX or y < 1 or y >= H - 1:
                return False
            for j in (i - 1, i + 1):
                if not self.okB[j] or self.occ[j] or self.h[j] != self.h[i]:
                    return False
            if not (self.okB[i - W] or self.okB[i + W]):
                return False
        cells = self.fp_cells(fam, x, y)
        return self.harvest_ok(cells) and self.local_ok(cells)

    def variant(self, fam, dominant):
        if dominant and self.rng.random() < 0.8:
            return self.rng.choice(dominant)
        return self.rng.choice(TREE_TYPES if fam == "tree" else GOLD_TYPES)

    def place(self, fam, x, y, zone, dominant=None):
        W = self.W
        mx = W - 1 - x
        if fam == "mine":
            offs, t_l, t_r = (-1, 0, 1), "goldmine", "goldmine"
        elif fam == "sheep":
            offs, t_l, t_r = (0,), "sheep", "sheep"
        else:
            offs = (0,)
            t_l = self.variant(fam, dominant)
            t_r = self.variant(fam, dominant)
        sides = [[self.idx(x + d, y) for d in offs], [self.idx(mx - d, y) for d in offs]]
        g = {"fam": fam, "zone": zone, "blocks": fam != "sheep",
             "items": [(t_l, x, y), (t_r, mx, y)], "sides": sides}
        self.groups.append(g)
        for side in sides:
            for c in side:
                self.occ[c] = 1
                if g["blocks"]:
                    self.blk[c] = 1
        return g

    def place_cluster(self, pool, n, fam, radius, zone, min_ok, same_h=False, cond=None,
                      prot_ok=False, dominant=None, tries=60):
        """Places up to n objects of fam in a window around a random seed from pool.
        Keeps the result only if at least min_ok were placed. Returns the count."""
        if not pool:
            return 0
        for _ in range(tries):
            sx, sy = self.rng.choice(pool)
            if not self.fits(fam, sx, sy, prot_ok):
                continue
            sh = self.h[self.idx(sx, sy)]
            cells = [(sx + dx, sy + dy) for dy in range(-radius, radius + 1)
                     for dx in range(-radius, radius + 1)]
            self.rng.shuffle(cells)
            mark = len(self.groups)
            got = 0
            for x, y in cells:
                if got >= n:
                    break
                if x < 0 or x > self.LEFT_MAX or y < 0 or y >= self.H:
                    continue
                i = self.idx(x, y)
                if same_h and self.h[i] != sh:
                    continue
                if cond is not None and not cond(i):
                    continue
                if not self.fits(fam, x, y, prot_ok):
                    continue
                self.place(fam, x, y, zone, dominant)
                got += 1
            if got >= min_ok:
                return got
            self.truncate(mark)
        return 0

    def left_cells(self):
        return [(x, y) for y in range(self.H) for x in range(self.LEFT_MAX + 1)]

    # ------------------------------------------------------------ phase 2: starting economy
    def place_economy(self):
        """Starting gold, flock and grove for every base on the left half (the mirror gives the others).
        With several left bases, each one only uses the cells closer to it than to the other bases."""
        first = self.dist0
        dists = [first] + [self.bfs(self.idx(*sp))[0] for sp in self.left_spawns[1:]]
        all_left = self.left_cells()
        for k, dist in enumerate(dists):
            self.dist0 = dist
            if len(dists) == 1:
                left = all_left
            else:
                def mine(c):
                    i = self.idx(*c)
                    return dist[i] >= 0 and all(o[i] < 0 or dist[i] < o[i] for j, o in enumerate(dists) if j != k)
                left = [c for c in all_left if mine(c)]
            self.place_base_economy(left)
        self.dist0 = first

    def place_base_economy(self, left):
        dist0 = self.dist0

        def gold_cond(i):
            return self.okB[i] and 8 <= dist0[i] <= 13

        pool = [(x, y) for (x, y) in left if gold_cond(self.idx(x, y))]
        got = self.place_cluster(pool, 5, "gold", 2, ZONE_PRIZE, 5, cond=gold_cond)
        self.stats["start_gold"] += got

        def flock_cond(i):
            return 5 <= dist0[i] <= 9 and self.okS[i] and not self.route[i]

        pool = [(x, y) for (x, y) in left if flock_cond(self.idx(x, y))]
        got = self.place_cluster(pool, 5, "sheep", 2, ZONE_SHEEP_START, 5, cond=flock_cond,
                                 prot_ok=True)
        self.stats["start_flock"] += got
        self.place_grove(left)

    def place_grove(self, left):
        """Starting grove: a blob of trees whose nearest tree is 9-13 steps from spawn 1 (on small
        maps, wider bands are tried so every map still gets a grove)."""
        dist0 = self.dist0
        # (seed band, blob band, nearest band, min size, max size)
        configs = [((10, 13), (8, 16), (9, 13), 16, 22),
                   ((8, 16), (7, 18), (8, 14), 12, 20),
                   ((6, 18), (5, 20), (7, 14), 10, 16)]
        for seed_band, blob_band, near_band, min_size, max_size in configs:
            seeds = [(x, y) for (x, y) in left
                     if self.okB[self.idx(x, y)] and seed_band[0] <= dist0[self.idx(x, y)] <= seed_band[1]]
            if not seeds:
                continue
            for _ in range(120):
                sx, sy = self.rng.choice(seeds)
                if not self.fits("tree", sx, sy):
                    continue
                mark = len(self.groups)
                dom = self.rng.sample(TREE_TYPES, 2)
                self.place("tree", sx, sy, ZONE_GROVE, dom)
                blob = [(sx, sy)]
                want = self.rng.randint(min_size, max_size)
                tries = 0
                while len(blob) < want and tries < 500:
                    tries += 1
                    bx, by = self.rng.choice(blob)
                    dx, dy = self.rng.choice(DIRS4 if self.rng.random() < 0.75 else DIRS8)
                    nx, ny = bx + dx, by + dy
                    if max(abs(nx - sx), abs(ny - sy)) > 4:
                        continue
                    if not self.inside(nx, ny) or not (blob_band[0] <= dist0[self.idx(nx, ny)] <= blob_band[1]):
                        continue
                    if not self.fits("tree", nx, ny):
                        continue
                    self.place("tree", nx, ny, ZONE_GROVE, dom)
                    blob.append((nx, ny))
                nearest = min(dist0[self.idx(x, y)] for x, y in blob)
                if len(blob) >= min_size and near_band[0] <= nearest <= near_band[1]:
                    self.stats["grove_trees"] += len(blob)
                    return
                self.truncate(mark)

    # ------------------------------------------------------------ phase 3: plateau prizes
    def place_prizes(self):
        W = self.W
        lvl1 = [[1 if v == 1 else 0 for v in row] for row in self.grid]
        for comp in T.plateau_components(lvl1, 1):
            left = sorted((x, y) for (x, y) in comp if x <= self.LEFT_MAX)
            pool = [(x, y) for (x, y) in left if self.okB[self.idx(x, y)]]
            if not pool:
                continue
            n_cl = min(6, max(1, round(len(left) / 600)))
            for _ in range(n_cl):
                got = self.place_cluster(pool, self.rng.randint(3, 6), "gold", 2, ZONE_PRIZE, 3,
                                         same_h=True)
                self.stats["prize_l1_clusters"] += 1 if got else 0
        top = max(max(row) for row in self.grid)
        for level in range(2, top + 1):           # high plateaus and summits: gold mines
            self.place_high_prizes(level)

    def place_high_prizes(self, level):
        lvl2 = [[1 if v == level else 0 for v in row] for row in self.grid]
        for comp in T.plateau_components(lvl2, 1):
            area = len(comp)
            left = sorted((x, y) for (x, y) in comp if x <= self.LEFT_MAX)
            pool = [(x, y) for (x, y) in left if self.okB[self.idx(x, y)]]
            if not pool:
                continue
            if area >= 150:
                n_mine = 2 if area >= 1200 else 1
                mines = []
                for _ in range(n_mine):
                    for _t in range(300):
                        x, y = self.rng.choice(pool)
                        if any(max(abs(x - mx), abs(y - my)) < 5 for mx, my in mines):
                            continue
                        if self.fits("mine", x, y):
                            self.place("mine", x, y, ZONE_PRIZE)
                            mines.append((x, y))
                            self.stats["goldmines"] += 1
                            break
                n_g = self.rng.randint(2, 4)
            else:
                n_g = self.rng.randint(2, 3)
            got = self.place_cluster(pool, n_g, "gold", 3, ZONE_PRIZE, 2, same_h=True)
            self.stats["prize_l2_stones"] += got

    # ------------------------------------------------------------ phase 4: contested lowland
    def place_contested(self):
        for path in self.mains:
            self.place_contested_on(path)

    def place_contested_on(self, path):
        W = self.W
        n = len(path)
        def pools_at(kk):
            x, y = self.xy(path[kk])
            gold_pool, sheep_pool = [], []
            for dy in range(-6, 7):
                for dx in range(-6, 7):
                    nx, ny = x + dx, y + dy
                    if not self.inside(nx, ny) or nx > self.LEFT_MAX:
                        continue
                    i = ny * W + nx
                    d = self.dprot[i]
                    if self.h[i] != 0 or d < 1:
                        continue
                    if d <= 3 and self.okB[i]:
                        gold_pool.append((nx, ny))
                    if d <= 4 and self.okS[i] and not self.route[i]:
                        sheep_pool.append((nx, ny))
            return gold_pool, sheep_pool

        k = self.rng.randint(30, 40)
        while k <= n / 2 - 15:
            # the target index may sit in a bad spot: search nearby route indices
            gold_pool, sheep_pool = [], []
            for off in (0, 4, -4, 8, -8, 12, -12):
                if not 0 <= k + off < n:
                    continue
                gold_pool, sheep_pool = pools_at(k + off)
                if len(gold_pool) >= 6:
                    break
            if gold_pool:
                got = self.place_cluster(gold_pool, self.rng.randint(3, 4), "gold", 2,
                                         ZONE_CONTESTED, 3, same_h=True)
                self.stats["contested_clusters"] += 1 if got else 0
            if sheep_pool:
                got = self.place_cluster(sheep_pool, self.rng.randint(4, 5), "sheep", 2,
                                         ZONE_SHEEP_CONTESTED, 4, same_h=True)
                self.stats["contested_flocks"] += 1 if got else 0
            k += self.rng.randint(45, 60)

    # ------------------------------------------------------------ phase 5: field sheep
    def place_sheep(self):
        W = self.W
        total = max(2, round(self.walk_total / 1500))
        per_side = max(1, round(total / 2))
        pool = [(x, y) for y in range(self.H) for x in range(self.LEFT_MAX + 1)
                if self.open8[self.idx(x, y)]]
        for _ in range(per_side):
            got = self.place_cluster(pool, self.rng.randint(4, 6), "sheep", 2, ZONE_SHEEP_FIELD, 4,
                                     same_h=True, cond=lambda i: self.open8[i])
            self.stats["field_flocks"] += 1 if got else 0

    # ------------------------------------------------------------ phase 6: forests
    def forest_candidates(self):
        W, H = self.W, self.H
        noise = T.value_noise(W, H, cell=17, seed=self.seed, octaves=2)
        nflat = [v for row in noise for v in row]
        sp = list(self.spawn.values())
        cand = []
        for y in range(H):
            for x in range(self.LEFT_MAX - 2):   # keep the centre band (last 3 left columns) open
                i = y * W + x
                if not self.okB[i] or self.occ[i]:
                    continue
                s = nflat[i]
                c = self.coast[i]
                if 0 <= c <= 3:
                    s += 0.12 * (4 - c) / 4.0
                r = self.rim[i]
                if 0 <= r <= 2:
                    s += 0.08 * (3 - r) / 3.0
                if any(max(abs(x - px), abs(y - py)) <= 12 for px, py in sp):
                    s -= 0.25
                if self.h[i] >= 2:
                    s -= 0.06
                cand.append((-s, i))
        cand.sort()
        return [i for _, i in cand]

    def components8(self, cells):
        W, H = self.W, self.H
        left = set(cells)
        seen = set()
        comps = []
        for start in sorted(left):
            if start in seen:
                continue
            seen.add(start)
            comp = [start]
            q = deque([start])
            while q:
                c = q.popleft()
                x, y = c % W, c // W
                for dx, dy in DIRS8:
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < W and 0 <= ny < H:
                        j = ny * W + nx
                        if j in left and j not in seen:
                            seen.add(j)
                            comp.append(j)
                            q.append(j)
            comps.append(sorted(comp))
        return comps

    def split_big(self, comp, max_size=260, per=160):
        if len(comp) <= max_size:
            return [comp]
        k = max(2, round(len(comp) / per))
        pts = [self.xy(i) for i in comp]
        seeds = [self.rng.choice(pts)]
        dmin = [(px - seeds[0][0]) ** 2 + (py - seeds[0][1]) ** 2 for px, py in pts]
        for _ in range(k - 1):
            j = max(range(len(pts)), key=lambda t: dmin[t])
            seeds.append(pts[j])
            sx, sy = pts[j]
            for t, (px, py) in enumerate(pts):
                d = (px - sx) ** 2 + (py - sy) ** 2
                if d < dmin[t]:
                    dmin[t] = d
        parts = [[] for _ in seeds]
        for i, (px, py) in zip(comp, pts):
            best = min(range(len(seeds)), key=lambda t: (px - seeds[t][0]) ** 2 + (py - seeds[t][1]) ** 2)
            parts[best].append(i)
        return [p for p in parts if p]

    def run_len(self, x, y):
        """Longest run of occupied cells (including this one) through (x, y) along its row or column,
        capped at 6. Trees are refused when a run reaches 6, so no solid wall can form."""
        W, H, occ = self.W, self.H, self.occ
        best = 1
        for axis in (0, 1):
            run = 1
            for sgn in (-1, 1):
                k = 1
                while k <= 5:
                    nx, ny = (x + sgn * k, y) if axis == 0 else (x, y + sgn * k)
                    if not (0 <= nx < W and 0 <= ny < H) or not occ[ny * W + nx]:
                        break
                    run += 1
                    k += 1
            best = max(best, run)
        return best

    def fill_part(self, part, zid, clump):
        W = self.W
        pset = set(part)
        edge = {}
        q = deque()
        for i in part:
            x, y = i % W, i // W
            if any(not self.inside(x + dx, y + dy) or (y + dy) * W + (x + dx) not in pset
                   for dx, dy in DIRS4):
                edge[i] = 0
                q.append(i)
        while q:
            c = q.popleft()
            d = edge[c]
            if d >= 3:
                continue
            x, y = c % W, c // W
            for dx, dy in DIRS4:
                nx, ny = x + dx, y + dy
                if self.inside(nx, ny):
                    j = ny * W + nx
                    if j in pset and j not in edge:
                        edge[j] = d + 1
                        q.append(j)
        density = self.rng.uniform(0.45, 0.62)
        dom = self.rng.sample(TREE_TYPES, 2)
        order = list(part)
        self.rng.shuffle(order)
        n = 0
        for i in order:
            e = edge.get(i, 3)
            p = density * (0.6 + 0.4 * min(e, 3) / 3.0) * (0.8 + 0.4 * clump[i])
            if self.rng.random() >= p:
                continue
            x, y = i % W, i // W
            if not self.fits("tree", x, y) or self.run_len(x, y) >= 6:
                continue
            self.place("tree", x, y, zid, dom)
            n += 1
        return n

    def grow_forests(self, elig, f, clump):
        k = int(round(f * len(elig)))
        zone = set(elig[:k])
        zid = 1
        for comp in self.components8(zone):
            for part in self.split_big(comp):
                if len(part) < 8:
                    continue
                mark = len(self.groups)
                n = self.fill_part(part, zid, clump)
                if n >= 6:
                    zid += 1
                else:
                    self.truncate(mark)

    def count_trees(self):
        return 2 * sum(1 for g in self.groups if g["fam"] == "tree")

    def place_forests(self):
        base = self.groups[:]
        elig = self.forest_candidates()
        clump = [v for row in T.value_noise(self.W, self.H, cell=6, seed=self.seed + 7, octaves=1)
                 for v in row]
        f = min(0.9, TREE_TARGET * self.walk_total / 2.0 / (0.42 * max(1, len(elig))))
        pct = 0.0
        for attempt in range(4):
            self.groups = base[:]
            self.rebuild_occ()
            self.grow_forests(elig, f, clump)
            self.integrity()
            pct = self.count_trees() / float(self.walk_total)
            self.stats["calibration_attempts"] = attempt + 1
            if TREE_RANGE[0] <= pct <= TREE_RANGE[1]:
                break
            f = min(0.95, f * min(2.0, max(0.5, TREE_TARGET / pct)))
        self.tree_pct = pct

    # ------------------------------------------------------------ phase 7: integrity
    def integrity(self):
        """Removes blocker pairs next to cut-off walkable cells, and resources without a reachable
        harvest cell, until a single flood fill from spawn 1 reaches every walkable cell."""
        W, N = self.W, self.N
        s1 = self.idx(*self.spawn[1])
        passes = 0
        removed = 0
        while True:
            passes += 1
            blocked = bytearray(N)
            owner = {}
            for gi, g in enumerate(self.groups):
                if g["blocks"]:
                    for side in g["sides"]:
                        for c in side:
                            blocked[c] = 1
                            owner[c] = gi
            dist, _ = self.bfs(s1, blocked)
            bad = set()
            cut = [i for i in range(N) if self.walk[i] and not blocked[i] and dist[i] < 0]
            for c in cut:
                for n in self.adj[c]:
                    if blocked[n]:
                        bad.add(owner[n])
            for gi, g in enumerate(self.groups):
                if not g["blocks"]:
                    continue
                for side in g["sides"]:
                    fp = set(side)
                    ok = False
                    for c in side:
                        x, y = c % W, c // W
                        for dx, dy in DIRS4:
                            nx, ny = x + dx, y + dy
                            if self.inside(nx, ny):
                                j = ny * W + nx
                                if j not in fp and dist[j] >= 0:
                                    ok = True
                    if not ok:
                        bad.add(gi)
            if not bad:
                self.stats["integrity_cut_left"] = len(cut)
                break
            removed += len(bad)
            self.groups = [g for gi, g in enumerate(self.groups) if gi not in bad]
            self.rebuild_occ()
        self.stats["integrity_removed"] += removed
        self.stats["integrity_passes"] += passes
        return passes, removed

    # ------------------------------------------------------------ run and report
    def run(self):
        self.build_terrain()
        self.build_protected()
        self.build_masks()
        self.rebuild_occ()
        self.place_economy()
        self.place_prizes()
        self.place_contested()
        self.place_sheep()
        self.integrity()
        self.place_forests()

    def output(self):
        items = []
        for g in self.groups:
            for t, x, y in g["items"]:
                items.append({"type": t, "x": x, "y": y})
        items.sort(key=lambda o: (o["y"], o["x"]))
        return items

    @staticmethod
    def family(t):
        return t.rstrip("0123456789")

    def report(self, items, runtime):
        W, N = self.W, self.N
        counts = Counter(self.family(o["type"]) for o in items)
        trees = counts["tree"]
        print(f"map {W}x{self.H}, walkable cells {self.walk_total}, seed {self.seed}")
        print("objects by family:", dict(sorted(counts.items())))
        print(f"trees {trees} = {100.0 * trees / self.walk_total:.2f}% of walkable cells")
        forests = len({g["zone"] for g in self.groups if g["fam"] == "tree" and g["zone"] >= 0})
        print(f"forests (tree zones kept): {forests}")
        print("starting economy:", {k: self.stats[k] for k in ("start_gold", "start_flock", "grove_trees")})
        print("plateau prizes: L1 clusters", self.stats["prize_l1_clusters"],
              "| L2 goldmines", self.stats["goldmines"], "| L2 stones", self.stats["prize_l2_stones"],
              "| contested clusters", self.stats["contested_clusters"],
              "| contested flocks", self.stats["contested_flocks"],
              "| field flocks", self.stats["field_flocks"])
        print(f"integrity: {self.stats['integrity_removed']} blocker groups removed in "
              f"{self.stats['integrity_passes']} passes; walkable cells still cut off: "
              f"{self.stats.get('integrity_cut_left', 0)}")
        print(f"calibration attempts: {self.stats['calibration_attempts']}")
        blocked = bytearray(N)
        for o in items:
            if C.OBJECT_TYPES[o["type"]]["blocks"]:
                for c in C.footprint_cells(o):
                    blocked[self.idx(*c)] = 1
        for p in sorted(self.spawn):
            dist, _ = self.bfs(self.idx(*self.spawn[p]), blocked)
            res = {12: Counter(), 15: Counter()}
            for o in items:
                fam = self.family(o["type"])
                cat = {"tree": "tree", "gold_stone": "gold", "goldmine": "gold", "sheep": "sheep"}.get(fam)
                if cat is None:
                    continue
                if C.OBJECT_TYPES[o["type"]]["blocks"]:
                    fp = C.footprint_cells(o)
                    fps = set(fp)
                    harvest = {(fx + dx, fy + dy) for fx, fy in fp for dx, dy in DIRS4} - fps
                else:
                    harvest = {(o["x"], o["y"])}
                steps = [dist[self.idx(hx, hy)] for hx, hy in harvest
                         if self.inside(hx, hy) and dist[self.idx(hx, hy)] >= 0]
                if not steps:
                    continue
                d = min(steps)
                for lim in (12, 15):
                    if d <= lim:
                        res[lim][cat] += 1
            print(f"player {p} within 12 steps: tree {res[12]['tree']}, gold {res[12]['gold']}, "
                  f"sheep {res[12]['sheep']} | within 15: tree {res[15]['tree']}, "
                  f"gold {res[15]['gold']}, sheep {res[15]['sheep']}")
        print(f"runtime {runtime:.1f} s")


def main(argv=None):
    ap = argparse.ArgumentParser(description="Generate resources.json for a map data folder.")
    ap.add_argument("--data", required=True, help="data directory with heightmap.txt, stairs.json, spawns.json")
    ap.add_argument("--seed", type=int, default=None, help="random seed (default: derived from the folder name)")
    ap.add_argument("--out", default=None, help="output file (default: DIR/resources.json)")
    args = ap.parse_args(argv)
    data_dir = os.path.abspath(args.data)
    if not os.path.isdir(data_dir):
        raise SystemExit(f"not a directory: {data_dir}")
    seed = args.seed
    if seed is None:
        seed = zlib.crc32(os.path.basename(data_dir.rstrip(os.sep)).encode("utf-8")) & 0x7FFFFFFF
    t0 = time.time()
    gen = Gen(data_dir, seed)
    gen.run()
    items = gen.output()
    out_path = os.path.abspath(args.out) if args.out else os.path.join(data_dir, "resources.json")
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w") as f:
        json.dump(items, f, indent=1)
        f.write("\n")
    runtime = time.time() - t0
    gen.report(items, runtime)
    print(f"wrote {out_path} ({len(items)} objects)")


if __name__ == "__main__":
    main()
