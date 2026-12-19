#!/usr/bin/env python3
"""QA validator for the Highlands map source data (see tools/mapgen/SPEC.md).

Usage (from the project root):
    python3 tools/mapgen/validate.py [--data DIR] [--strict]

Each check runs independently; a crashing check is reported as FAIL.
Exit code: 0 when there are no FAILs (with --strict, WARNs also give 1).
"""
import argparse
import os
import sys
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import game.tools.mapgen.common as common  # noqa: E402  (shared library, read-only)

C_PLAYERS = common.PLAYER_COUNTS

OBJECT_TYPES = common.OBJECT_TYPES
DIRS4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
CAP = 10                 # max offending items listed per check
SPAWN_HALF = 4           # 9x9 square = radius 4
RESOURCE_MIN_SPAWN_DIST = 3
ECON_RANGE = 15          # path steps for the economy check
ECON_MIN = {"tree": 8, "gold": 3, "sheep": 3}
WALLED_LIMIT = 15


class Blocked(Exception):
    """A check cannot run because a dependency (file, spawn, ...) is unavailable."""


def is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def cell(x, y):
    return f"({x},{y})"


def fmt_list(items, sep="; "):
    items = list(items)
    shown = sep.join(items[:CAP])
    if len(items) > CAP:
        shown += f"{sep}... and {len(items) - CAP} more"
    return shown


def cheb(a, b):
    return max(abs(a[0] - b[0]), abs(a[1] - b[1]))


def family(t):
    return t.rstrip("0123456789")


def econ_category(t):
    f = family(t)
    if f == "tree":
        return "tree"
    if f in ("gold_stone", "goldmine"):
        return "gold"
    if f == "sheep":
        return "sheep"
    return None


# ---------------------------------------------------------------- fast navigation
class Nav:
    """Same movement rules as common.neighbors, but walkable_grid is computed once.

    `blocked` cells are treated as unwalkable (used for objects / path blocking).
    """

    def __init__(self, grid, stairs, blocked=()):
        self.grid = grid
        self.H = len(grid)
        self.W = len(grid[0])
        self.walk = common.walkable_grid(grid, stairs)
        for (x, y) in blocked:
            if 0 <= x < self.W and 0 <= y < self.H:
                self.walk[y][x] = False
        self.tops = {}
        for s in stairs:
            c = common.stair_cells(s)
            self.tops[c["top"]] = c

    def ok(self, x, y):
        return 0 <= x < self.W and 0 <= y < self.H and self.walk[y][x]

    def neighbors(self, x, y):
        if (x, y) in self.tops:
            c = self.tops[(x, y)]
            return [p for p in (c["bottom"], c["upper"]) if self.ok(*p)]
        out = []
        for dx, dy in DIRS4:
            nx, ny = x + dx, y + dy
            if not self.ok(nx, ny):
                continue
            if (nx, ny) in self.tops:
                c = self.tops[(nx, ny)]
                if (x, y) in (c["bottom"], c["upper"]):
                    out.append((nx, ny))
                continue
            if self.grid[ny][nx] == self.grid[y][x]:
                out.append((nx, ny))
        return out

    def bfs(self, start):
        """Returns (dist, parent) dictionaries from start. Empty if start is not walkable."""
        if not self.ok(*start):
            return {}, {}
        dist = {start: 0}
        parent = {}
        q = deque([start])
        while q:
            cur = q.popleft()
            for n in self.neighbors(*cur):
                if n not in dist:
                    dist[n] = dist[cur] + 1
                    parent[n] = cur
                    q.append(n)
        return dist, parent


# ---------------------------------------------------------------- data context
class Ctx:
    def __init__(self, data_dir):
        self.dir = data_dir
        self._cache = {}

    def _cached(self, key, fn):
        if key not in self._cache:
            try:
                self._cache[key] = ("ok", fn())
            except Exception as e:  # cache failures too, so every check reports them
                self._cache[key] = ("err", e)
        status, value = self._cache[key]
        if status == "err":
            raise value
        return value

    def grid(self):
        def load():
            try:
                return common.load_heightmap(self.dir)
            except (ValueError, OSError) as e:
                raise Blocked(f"heightmap.txt: {e}")
        return self._cached("grid", load)

    @property
    def H(self):
        return len(self.grid())

    @property
    def W(self):
        return len(self.grid()[0])

    def inside(self, x, y):
        return 0 <= x < self.W and 0 <= y < self.H

    def raw(self, name):
        def load():
            try:
                data = common.load_list(self.dir, name)
            except (ValueError, OSError) as e:
                raise Blocked(f"{name}: cannot read ({e})")
            if not isinstance(data, list):
                raise Blocked(f"{name}: expected a JSON list")
            return data
        return self._cached("raw:" + name, load)

    def stairs(self):
        """Structurally valid stairs (placement is checked separately)."""
        def build():
            return [s for s in self.raw("stairs.json")
                    if isinstance(s, dict) and is_int(s.get("x")) and is_int(s.get("y"))]
        return self._cached("stairs", build)

    def spawns(self):
        """{player: (x, y)} for valid spawns inside the map."""
        def build():
            out = {}
            for s in self.raw("spawns.json"):
                if not isinstance(s, dict) or not is_int(s.get("x")) or not is_int(s.get("y")):
                    continue
                p = s.get("player")
                if is_int(p) and 1 <= p <= max(C_PLAYERS) and self.inside(s["x"], s["y"]):
                    out[p] = (s["x"], s["y"])
            return out
        return self._cached("spawns", build)

    def spawn(self, p):
        sp = self.spawns()
        if p not in sp:
            raise Blocked(f"spawn {p} missing or invalid (see check 10)")
        return sp[p]

    def players(self):
        """Player numbers 1..n of spawns.json (at least 1 and 2, so a missing spawn is reported)."""
        return list(range(1, max(2, len(self.raw("spawns.json"))) + 1))

    def other_players(self):
        return [p for p in self.players() if p != 1]

    def objects(self):
        """Valid objects (known type, integer in-map base cell) from resources.json and decor.json."""
        def build():
            out = []
            for src in ("resources.json", "decor.json"):
                for o in self.raw(src):
                    if not isinstance(o, dict):
                        continue
                    t, x, y = o.get("type"), o.get("x"), o.get("y")
                    if not isinstance(t, str) or t not in OBJECT_TYPES:
                        continue
                    if not (is_int(x) and is_int(y)) or not self.inside(x, y):
                        continue
                    out.append({"src": src, "type": t, "x": x, "y": y, "info": OBJECT_TYPES[t]})
            return out
        return self._cached("objects", build)

    def resources(self):
        return [o for o in self.objects() if o["info"]["category"] == "resource"]

    def land_ok(self):
        """Walkable ignoring stairs: not water, not cliff."""
        return self._cached("land_ok", lambda: common.walkable_grid(self.grid(), []))

    def stair_cells_all(self):
        def build():
            out = set()
            for s in self.stairs():
                c = common.stair_cells(s)
                out.update([c["top"], c["bottom"], c["upper"]])
            return out
        return self._cached("stair_cells", build)

    def stair_adjacent(self):
        def build():
            out = set()
            for s in self.stairs():
                c = common.stair_cells(s)
                for bx, by in (c["bottom"], c["upper"]):
                    for dx, dy in DIRS4:
                        out.add((bx + dx, by + dy))
            return out
        return self._cached("stair_adj", build)

    def nav_terrain(self):
        return self._cached("nav_terrain", lambda: Nav(self.grid(), self.stairs()))

    def terrain_bfs(self):
        return self._cached("terrain_bfs", lambda: self.nav_terrain().bfs(self.spawn(1)))

    def blocking(self):
        return [o for o in self.objects() if o["info"]["blocks"]]

    @staticmethod
    def footprint(o):
        return common.footprint_cells({"type": o["type"], "x": o["x"], "y": o["y"]})

    def blocked_cells(self):
        def build():
            out = set()
            for o in self.blocking():
                out.update(self.footprint(o))
            return out
        return self._cached("blocked", build)

    def nav_objects(self):
        return self._cached("nav_obj", lambda: Nav(self.grid(), self.stairs(), self.blocked_cells()))

    def obj_bfs(self, p):
        return self._cached(("obj_bfs", p), lambda: self.nav_objects().bfs(self.spawn(p)))

    def harvest_cells(self, o):
        """Cells from which a worker can harvest object o: 4-neighbours of its footprint
        (for non-blocking objects the base cell itself is the footprint and is harvestable)."""
        blocks = o["info"]["blocks"]
        fp = self.footprint(o) if blocks else [(o["x"], o["y"])]
        fps = set(fp)
        out = set()
        for fx, fy in fp:
            for dx, dy in DIRS4:
                n = (fx + dx, fy + dy)
                if n not in fps:
                    out.add(n)
        if not blocks:
            out.add((o["x"], o["y"]))
        return sorted(out)


# ---------------------------------------------------------------- terrain checks
def check_heightmap(ctx, r):
    g = ctx.grid()
    W, H = len(g[0]), len(g)
    if any(len(row) != W for row in g):
        r.error("rows have different lengths")
    r.info(f"{W}x{H} map")


def check_height_steps(ctx, r):
    g, W, H = ctx.grid(), ctx.W, ctx.H
    bad_water, bad_step = [], []
    for y in range(H):
        for x in range(W):
            for dx, dy in ((1, 0), (0, 1)):
                nx, ny = x + dx, y + dy
                if nx >= W or ny >= H:
                    continue
                a, b = g[y][x], g[ny][nx]
                pair = f"{cell(x, y)}-{cell(nx, ny)}"
                if min(a, b) == -1 and max(a, b) > common.MAX_SHORE_LEVEL:
                    bad_water.append(pair)
                elif a != -1 and b != -1 and abs(a - b) > 1:
                    bad_step.append(f"{pair} ({a} vs {b})")
    if bad_water:
        r.error(f"water touches height > {common.MAX_SHORE_LEVEL}: " + fmt_list(bad_water, ", "))
    if bad_step:
        r.error("height differs by more than 1: " + fmt_list(bad_step, ", "))


def check_thickness(ctx, r):
    g, W, H = ctx.grid(), ctx.W, ctx.H
    for L in range(common.MAX_LEVEL + 1):
        for kind, inside in (("ge", lambda v, L=L: v >= L), ("lt", lambda v, L=L: v < L)):
            label = f"height>={L}" if kind == "ge" else f"height<{L}"
            mask = [[inside(g[y][x]) for x in range(W)] for y in range(H)]
            covered = [[False] * W for _ in range(H)]
            for y in range(H - 1):
                for x in range(W - 1):
                    if mask[y][x] and mask[y][x + 1] and mask[y + 1][x] and mask[y + 1][x + 1]:
                        for cx, cy in ((x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)):
                            covered[cy][cx] = True
            bad = [cell(x, y) for y in range(H) for x in range(W)
                   if mask[y][x] and not covered[y][x]]
            if bad:
                r.error(f"{label} cells not in any fully-inside 2x2 block of the same kind (1-wide strip): "
                        + fmt_list(bad, ", "))


def check_border(ctx, r):
    g, W, H = ctx.grid(), ctx.W, ctx.H
    bad = [cell(x, y) for y in range(H) for x in range(W)
           if (x in (0, W - 1) or y in (0, H - 1)) and g[y][x] != -1]
    if bad:
        r.warn("outer ring must be water: " + fmt_list(bad, ", "))


def check_mirror(ctx, r):
    g, W, H = ctx.grid(), ctx.W, ctx.H
    bad = [cell(x, y) for y in range(H) for x in range(W)
           if x < W - 1 - x and g[y][x] != g[y][W - 1 - x]]
    if bad:
        r.warn(f"{len(bad)} mirrored pair(s) differ: " + fmt_list(bad, ", "))


# ---------------------------------------------------------------- stair checks
def check_stair_placement(ctx, r):
    g = ctx.grid()
    bad = []
    for i, s in enumerate(ctx.raw("stairs.json")):
        if not isinstance(s, dict) or not is_int(s.get("x")) or not is_int(s.get("y")):
            bad.append(f"stairs.json[{i}] malformed: {s!r}")
            continue
        err = common.stair_error(g, s)
        if err:
            bad.append(f"stair at {cell(s['x'], s['y'])} (side {s.get('side')}, to {s.get('to')}): {err}")
    if bad:
        r.error(fmt_list(bad))


def check_stair_overlap(ctx, r):
    seen = {}
    for s in ctx.stairs():
        c = common.stair_cells(s)
        for key in ("top", "bottom"):
            seen.setdefault(c[key], []).append(cell(s["x"], s["y"]))
    dups = [f"{cell(*k)} used by stairs at {', '.join(v)}" for k, v in seen.items() if len(v) > 1]
    if dups:
        r.error(fmt_list(dups))


def check_stair_landing(ctx, r):
    g, W, H = ctx.grid(), ctx.W, ctx.H
    walk = common.walkable_grid(g, ctx.stairs())
    bad = []
    for s in ctx.stairs():
        c = common.stair_cells(s)
        (tx, ty), (bx, by) = c["top"], c["bottom"]
        if not ctx.inside(bx, by):
            bad.append(f"stair at {cell(s['x'], s['y'])}: bottom cell off map")
            continue
        h = g[by][bx]
        ok = False
        for dx, dy in DIRS4:
            nx, ny = bx + dx, by + dy
            if (nx, ny) == (tx, ty):
                continue
            if 0 <= nx < W and 0 <= ny < H and walk[ny][nx] and g[ny][nx] == h:
                ok = True
                break
        if not ok:
            bad.append(f"stair at {cell(s['x'], s['y'])}: no walkable height-{h} cell beside bottom {cell(bx, by)}")
    if bad:
        r.error(fmt_list(bad))


def check_levels(ctx, r):
    g = ctx.grid()
    present = sorted({v for row in g for v in row if v >= 1})
    served = {s.get("to") for s in ctx.stairs()}
    missing = [L for L in present if L not in served]
    if missing:
        r.error("no stair leads to level(s): " + ", ".join(map(str, missing)))


# ---------------------------------------------------------------- spawn checks
def check_spawns(ctx, r):
    g = ctx.grid()
    raw = ctx.raw("spawns.json")
    if len(raw) not in C_PLAYERS:
        r.error(f"expected {' or '.join(map(str, C_PLAYERS))} spawns, found {len(raw)}")
    players = [s.get("player") for s in raw if isinstance(s, dict)]
    if len(players) != len(raw) or not all(is_int(p) for p in players) \
            or sorted(players) != list(range(1, len(raw) + 1)):
        r.error(f"spawns must be players 1..{len(raw)} exactly once, found players {players}")
    problems = []
    for s in raw:
        if not isinstance(s, dict) or not is_int(s.get("x")) or not is_int(s.get("y")):
            problems.append(f"malformed spawn {s!r}")
            continue
        x, y = s["x"], s["y"]
        if not ctx.inside(x, y):
            problems.append(f"spawn {s.get('player')} at {cell(x, y)} is outside the map")
        elif g[y][x] != 0:
            problems.append(f"spawn {s.get('player')} at {cell(x, y)} is on height {g[y][x]}, must be 0")
    if problems:
        r.error(fmt_list(problems))


def check_spawn_square(ctx, r):
    land = ctx.land_ok()
    stair_set = ctx.stair_cells_all()
    for p in ctx.players():
        sx, sy = ctx.spawn(p)
        outside, unwalk, on_stair = [], [], []
        for dy in range(-SPAWN_HALF, SPAWN_HALF + 1):
            for dx in range(-SPAWN_HALF, SPAWN_HALF + 1):
                x, y = sx + dx, sy + dy
                if not ctx.inside(x, y):
                    outside.append((x, y))
                    continue
                if not land[y][x]:
                    unwalk.append((x, y))
                if (x, y) in stair_set:
                    on_stair.append((x, y))
        if outside:
            r.error(f"spawn {p} 9x9 square leaves the map ({len(outside)} cells)")
        if unwalk:
            r.error(f"spawn {p} 9x9 square has unwalkable cells: " + fmt_list([cell(*c) for c in unwalk], ", "))
        if on_stair:
            r.error(f"spawn {p} 9x9 square contains stair cells: " + fmt_list([cell(*c) for c in on_stair], ", "))


def check_spawn_mirror(ctx, r):
    sp = ctx.spawns()
    placed = set(sp.values())
    for p, (x1, y1) in sorted(sp.items()):
        exp = (ctx.W - 1 - x1, y1)
        if exp not in placed:
            r.warn(f"no spawn at {cell(*exp)}, the mirror of spawn {p}")


# ---------------------------------------------------------------- reachability checks
def check_reach_terrain(ctx, r):
    dist, _ = ctx.terrain_bfs()
    sp1 = ctx.spawn(1)
    if sp1 not in dist:
        r.error(f"spawn 1 {cell(*sp1)} is not walkable")
        return
    walk = ctx.nav_terrain().walk
    unreach = [cell(x, y) for y in range(ctx.H) for x in range(ctx.W)
               if walk[y][x] and (x, y) not in dist]
    if unreach:
        r.error(f"{len(unreach)} walkable cell(s) unreachable from spawn 1: " + fmt_list(unreach, ", "))
    else:
        r.info(f"all {len(dist)} walkable cells reachable from spawn 1")


def check_spawn2_reachable(ctx, r):
    dist, _ = ctx.terrain_bfs()
    for p in ctx.other_players():
        sp = ctx.spawn(p)
        if sp not in dist:
            r.error(f"spawn {p} {cell(*sp)} unreachable from spawn 1")
        else:
            r.info(f"shortest spawn1->spawn{p} path {dist[sp]} steps")


def check_two_routes(ctx, r):
    dist, parent = ctx.terrain_bfs()
    sp1 = ctx.spawn(1)
    for p in ctx.other_players():
        sp2 = ctx.spawn(p)
        if sp2 not in dist:
            r.skip(f"spawn {p} unreachable (see check 14)")
            continue
        path = []
        c = sp2
        while c != sp1:
            path.append(c)
            c = parent[c]
        base = set()
        for sp in (sp1, sp2):
            for dy in range(-SPAWN_HALF, SPAWN_HALF + 1):
                for dx in range(-SPAWN_HALF, SPAWN_HALF + 1):
                    base.add((sp[0] + dx, sp[1] + dy))
        blocked = [c for c in path if c not in base]
        dist2, _ = Nav(ctx.grid(), ctx.stairs(), blocked).bfs(sp1)
        if sp2 not in dist2:
            r.warn(f"blocking the {len(blocked)} shortest-path cells outside the base squares cuts spawn {p} off "
                   "(single chokepoint route)")


# ---------------------------------------------------------------- object checks
def check_object_schema(ctx, r):
    g = ctx.grid()
    errs = []
    for src, want_resource in (("resources.json", True), ("decor.json", False)):
        for i, o in enumerate(ctx.raw(src)):
            where = f"{src}[{i}]"
            if not isinstance(o, dict):
                errs.append(f"{where} is not an object")
                continue
            t, x, y = o.get("type"), o.get("x"), o.get("y")
            if not isinstance(t, str) or t not in OBJECT_TYPES:
                errs.append(f"{where} unknown type {t!r}")
                continue
            if not (is_int(x) and is_int(y)):
                errs.append(f"{where} {t} has non-integer coordinates {x!r},{y!r}")
                continue
            if not ctx.inside(x, y):
                errs.append(f"{where} {t} at {cell(x, y)} is outside the map")
                continue
            cat = OBJECT_TYPES[t]["category"]
            if want_resource and cat != "resource":
                errs.append(f"{where} {t} has category '{cat}' but resources.json only takes 'resource'")
            if not want_resource and cat == "resource":
                errs.append(f"{where} {t} is a resource but decor.json only takes non-resources")
    if errs:
        r.error(fmt_list(errs))


def check_object_placement(ctx, r):
    g = ctx.grid()
    land = ctx.land_ok()
    stair_set = ctx.stair_cells_all()
    bad = []
    for o in ctx.objects():
        x, y, on = o["x"], o["y"], o["info"]["on"]
        label = f"{o['type']} at {cell(x, y)}"
        if on == "land":
            if not land[y][x]:
                bad.append(f"{label} must stand on walkable land (base is water or cliff)")
            elif (x, y) in stair_set:
                bad.append(f"{label} is on a stair cell")
        elif on == "water":
            if g[y][x] != -1:
                bad.append(f"{label} must stand on water")
    if bad:
        r.error(fmt_list(bad))


def check_blocking_footprints(ctx, r):
    g = ctx.grid()
    land = ctx.land_ok()
    stair_all = ctx.stair_cells_all()
    stair_adj = ctx.stair_adjacent()
    spawns = ctx.spawns()
    owner = {}
    bad = []
    for o in ctx.blocking():
        base = (o["x"], o["y"])
        label = f"{o['type']} at {cell(*base)}"
        fp = ctx.footprint(o)
        if any(not ctx.inside(fx, fy) for fx, fy in fp):
            bad.append(f"{label}: footprint leaves the map")
            continue
        base_h = g[base[1]][base[0]]
        problems = []
        is_resource = o["info"]["category"] == "resource"
        for fc in fp:
            fx, fy = fc
            if not land[fy][fx] or g[fy][fx] != base_h:
                problems.append("footprint must be walkable land of the base height")
            if fc in stair_all or fc in stair_adj:
                problems.append("footprint touches a stair")
            if fc in owner and owner[fc] != base:
                problems.append(f"footprint overlaps the object at {cell(*owner[fc])}")
            owner[fc] = base
            for p, sp in spawns.items():
                d = cheb(fc, sp)
                if d > SPAWN_HALF:
                    continue
                if is_resource and d >= RESOURCE_MIN_SPAWN_DIST:
                    continue
                problems.append(f"footprint {cell(*fc)} is {d} from spawn {p} (too close)")
        if problems:
            bad.append(f"{label}: " + "; ".join(dict.fromkeys(problems)))
    if bad:
        r.error(fmt_list(bad))


def check_base_duplicates(ctx, r):
    seen = {}
    for o in ctx.objects():
        if o["info"]["category"] == "cloud":
            continue
        seen.setdefault((o["x"], o["y"]), []).append(o["type"])
    dups = [f"{cell(*k)} holds {', '.join(v)}" for k, v in seen.items() if len(v) > 1]
    if dups:
        r.warn(f"{len(dups)} base cell(s) hold more than one object: " + fmt_list(dups))


def check_objects_reachability(ctx, r):
    dist, _ = ctx.obj_bfs(1)
    for p in ctx.other_players():
        sp2 = ctx.spawn(p)
        if sp2 not in dist:
            r.error(f"spawn {p} {cell(*sp2)} unreachable from spawn 1 with objects blocking")
    bad = []
    for s in ctx.stairs():
        c = common.stair_cells(s)
        for key in ("bottom", "upper"):
            if c[key] not in dist:
                bad.append(f"stair at {cell(s['x'], s['y'])}: {key} cell {cell(*c[key])} unreachable")
    for o in ctx.resources():
        if not any(h in dist for h in ctx.harvest_cells(o)):
            bad.append(f"{o['type']} at {cell(o['x'], o['y'])} has no reachable cell beside it for workers")
    if bad:
        r.error(fmt_list(bad))


def check_walled_off(ctx, r):
    tdist, _ = ctx.terrain_bfs()
    odist, _ = ctx.obj_bfs(1)
    blocked = ctx.blocked_cells()
    cut = sorted(c for c in tdist if c not in blocked and c not in odist)
    if len(cut) > WALLED_LIMIT:
        r.warn(f"{len(cut)} walkable cells are cut off only by objects (limit {WALLED_LIMIT}), e.g. "
               + fmt_list([cell(*c) for c in cut], ", "))


def check_resource_mirror(ctx, r):
    W = ctx.W
    res = ctx.resources()
    keys = {(family(o["type"]), o["x"], o["y"]) for o in res}
    missing = [f"{o['type']} at {cell(o['x'], o['y'])}" for o in res
               if (family(o["type"]), W - 1 - o["x"], o["y"]) not in keys]
    if missing:
        r.warn(f"{len(missing)} resource(s) have no mirror: " + fmt_list(missing))


def check_economy(ctx, r):
    if not ctx.raw("resources.json"):
        r.skip("resources.json is empty")
        return
    res = ctx.resources()
    counts = {}
    players = ctx.players()
    for p in players:
        dist, _ = ctx.obj_bfs(p)
        cnt = {"tree": 0, "gold": 0, "sheep": 0}
        for o in res:
            cat = econ_category(o["type"])
            if cat is None:
                continue
            steps = [dist[h] for h in ctx.harvest_cells(o) if h in dist]
            if steps and min(steps) <= ECON_RANGE:
                cnt[cat] += 1
        counts[p] = cnt
    for cat in ("tree", "gold", "sheep"):
        if len({counts[p][cat] for p in players}) > 1:
            r.warn(f"{cat} within {ECON_RANGE} steps differ: "
                   + " vs ".join(f"P{p} {counts[p][cat]}" for p in players))
    for p in players:
        for cat, need in ECON_MIN.items():
            if counts[p][cat] < need:
                r.warn(f"player {p} has {counts[p][cat]} {cat} within {ECON_RANGE} steps (min {need})")
    r.info(f"within {ECON_RANGE} steps: "
           + ", ".join(f"P{p} {dict(counts[p])}" for p in players))


CHECKS = [
    ("01 heightmap loads and is rectangular", check_heightmap),
    ("02 height steps", check_height_steps),
    ("03 minimum thickness (2x2)", check_thickness),
    ("04 outer ring is water", check_border),
    ("05 mirror symmetry of terrain", check_mirror),
    ("06 stairs pass common.stair_error", check_stair_placement),
    ("07 no two stairs share a cell", check_stair_overlap),
    ("08 stair bottom has walkable same-height neighbour", check_stair_landing),
    ("09 every level has a stair", check_levels),
    ("10 exactly 2 or 4 spawns on height 0", check_spawns),
    ("11 spawn 9x9 squares walkable, no stairs", check_spawn_square),
    ("12 spawn mirror", check_spawn_mirror),
    ("13 terrain reachable from spawn 1", check_reach_terrain),
    ("14 every spawn reachable from spawn 1", check_spawn2_reachable),
    ("15 two routes from spawn 1 to every spawn", check_two_routes),
    ("16 object types, coordinates and file categories", check_object_schema),
    ("17 object placement (land/water)", check_object_placement),
    ("18 blocking footprints", check_blocking_footprints),
    ("19 no duplicate base cells", check_base_duplicates),
    ("20 reachability with objects", check_objects_reachability),
    ("21 walled-off area", check_walled_off),
    ("22 resource mirror", check_resource_mirror),
    ("23 per-player economy", check_economy),
]


class Result:
    def __init__(self, name):
        self.name = name
        self.errors = []
        self.warns = []
        self.infos = []
        self.skipped = None

    def error(self, msg):
        self.errors.append(msg)

    def warn(self, msg):
        self.warns.append(msg)

    def info(self, msg):
        self.infos.append(msg)

    def skip(self, msg):
        self.skipped = msg


def run_check(ctx, name, fn):
    r = Result(name)
    try:
        fn(ctx, r)
    except Blocked as e:
        r.error(str(e))
    except Exception as e:  # a crashing check must not stop the others
        r.error(f"check crashed: {type(e).__name__}: {e}")
    if r.skipped is not None:
        return "INFO", f"{name}: skipped, {r.skipped}"
    parts = r.errors + r.warns + r.infos
    detail = "; ".join(parts)
    if r.errors:
        return "FAIL", f"{name}: {detail}"
    if r.warns:
        return "WARN", f"{name}: {detail}"
    return "PASS", f"{name}" + (f": {detail}" if detail else "")


def main(argv=None):
    ap = argparse.ArgumentParser(description="Validate Highlands map source data.")
    ap.add_argument("--data", default=None, help="data directory (default: tools/mapgen/data)")
    ap.add_argument("--strict", action="store_true", help="WARNs also cause exit code 1")
    args = ap.parse_args(argv)
    data_dir = os.path.abspath(args.data) if args.data else os.path.join(HERE, "data")

    ctx = Ctx(data_dir)
    n_fail = n_warn = 0
    for name, fn in CHECKS:
        status, line = run_check(ctx, name, fn)
        if status == "FAIL":
            n_fail += 1
        elif status == "WARN":
            n_warn += 1
        print(f"[{status}] {line}")

    if n_fail:
        print(f"RESULT: FAIL ({n_fail} errors, {n_warn} warnings)")
    else:
        print(f"RESULT: PASS (0 errors, {n_warn} warnings)")
    return 1 if (n_fail or (args.strict and n_warn)) else 0


if __name__ == "__main__":
    sys.exit(main())
