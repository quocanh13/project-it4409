#!/usr/bin/env python3
"""Random 2v2 maps: coast, lakes, hills, forests and resources differ with every seed.

    python3 tools/mapgen/random_map.py 1 2 3              # writes public/assets/maps/ngaunhien1.json ...
    python3 tools/mapgen/random_map.py --size 400 1 2     # 400x400: ngaunhien1_400.json ...

Every player gets the same amount of starting resources (7 berry bushes, 7 gold, 5 stone, two herds of
6 sheep, 4 pigs, 2 bears, a wood next to the base) at random places.

The map file holds terrain and decorations only. Trees, gold, sheep and pigs are listed in the "entities" of
the .logic.json file: the game creates the real Tree, Gold, Sheep and Pig objects from it. Decorations
(bushes, rocks, ducks, clouds) are only drawn; nothing in the logic file treats them as an obstacle.
"""
import contextlib
import heapq
import io
import json
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import game.tools.mapgen.build as build  # noqa: E402
import game.tools.mapgen.common as C  # noqa: E402
import game.tools.mapgen.terrain_tools as T  # noqa: E402

SMALL = 144
N = SMALL            # side of the map in cells, see set_size()
BASE_RADIUS = 11     # flat open ground around a town centre


def set_size(side):
    global N
    N = side


def k():
    """How many times longer the side is than on a small map. Large shapes grow by this."""
    return N / SMALL


def area():
    """How many small maps fit on the map. Counts of things grow by this."""
    return k() * k()


def map_name(style, number):
    return f"{style}{number}" if N == SMALL else f"{style}{number}_{N}"


def dist(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def pick_spawns(rng):
    """One base somewhere in each quarter: team A (players 1, 2) west, team B (3, 4) east."""
    spawns = []
    for qx, qy in ((0, 0), (0, 1), (1, 1), (1, 0)):
        x, y = round(rng.randint(22, 45) * k()), round(rng.randint(22, 45) * k())
        spawns.append((N - 1 - x if qx else x, N - 1 - y if qy else y))
    return spawns


def terrain(rng, seed, spawns):
    coast = T.value_noise(N, N, cell=round(22 * k() ** 0.5), seed=seed * 7 + 1, octaves=3)
    relief = T.value_noise(N, N, cell=round(24 * k() ** 0.5), seed=seed * 7 + 2, octaves=3)
    detail = T.value_noise(N, N, cell=9, seed=seed * 7 + 3, octaves=2)
    grid = T.new_grid(N, N, 0)

    # Wavy coast.
    for y in range(N):
        for x in range(N):
            edge = min(x, y, N - 1 - x, N - 1 - y)
            if edge < 2 + coast[y][x] ** 2 * 18 * k() ** 0.5:
                grid[y][x] = C.WATER

    # Hills where the relief noise is high: the higher it is, the more levels.
    height = [[relief[y][x] * 0.8 + detail[y][x] * 0.2 for x in range(N)] for y in range(N)]
    ranked = sorted(v for row in height for v in row)
    t1, t2, t3 = (ranked[int(len(ranked) * q)] for q in (0.72, 0.87, 0.955))
    for y in range(N):
        for x in range(N):
            if grid[y][x] == 0:
                v = height[y][x]
                grid[y][x] = 3 if v > t3 else 2 if v > t2 else 1 if v > t1 else 0

    def away_from_bases(x, y, margin):
        return all(dist((x, y), s) > margin for s in spawns)

    # Lakes of random size and shape.
    lakes, wanted = 0, round(rng.randint(3, 7) * area() * 0.7)
    for attempt in range(round(200 * area())):
        if lakes >= wanted:
            break
        cx, cy = rng.randint(18, N - 19), rng.randint(18, N - 19)
        rx, ry = rng.randint(4, 12), rng.randint(3, 10)
        if N != SMALL and rng.random() < 0.15:      # a few big lakes
            rx, ry = rx * 2, ry * 2
        if not away_from_bases(cx, cy, BASE_RADIUS + max(rx, ry) + 5):
            continue
        for part in range(rng.randint(1, 3)):
            px, py = cx + rng.randint(-rx, rx) * part // 2, cy + rng.randint(-ry, ry) * part // 2
            mask = T.blob_mask(N, N, px, py, max(3, rx - part * 2), max(3, ry - part), seed=seed * 100 + attempt * 5 + part, wobble=0.3)
            T.paint(grid, mask, C.WATER)
        lakes += 1

    for sx, sy in spawns:
        mask = T.blob_mask(N, N, sx, sy, BASE_RADIUS + 1, BASE_RADIUS + 1, seed=seed + sx * 3 + sy, wobble=0.18)
        T.paint(grid, mask, 0)
        T.clear_square(grid, sx, sy, 8, 0)
    T.enforce_rules(grid, border=2, symmetric=False)
    return grid


def place_stairs(rng, grid):
    stairs = []
    for level in (1, 2, 3):
        components = T.plateau_components(grid, level)
        number = {cell: i for i, component in enumerate(components) for cell in component}
        candidates = [[] for _ in components]
        for s in T.stair_candidates(grid, level, stairs):
            candidates[number[C.stair_cells(s)["upper"]]].append(s)
        # cells of the stairs so far and their neighbours: a new stair must stay clear of them
        taken = {(x + a, y + b) for x, y in T._stair_cell_set(stairs) for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))}
        for component, options in zip(components, candidates):
            rng.shuffle(options)
            wanted = max(2, min(7 if N == SMALL else 24, len(component) // (90 if N == SMALL else 170)))
            chosen = []
            for s in options:
                if len(chosen) >= wanted:
                    break
                if all(dist((s["x"], s["y"]), (c["x"], c["y"])) > 9 for c in chosen):
                    cells = C.stair_cells(s).values()
                    if any(c in taken for c in cells):
                        continue
                    stairs.append(s)
                    chosen.append(s)
                    taken.update((x + a, y + b) for x, y in cells for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)))
    return stairs


def make_terrain(rng, seed):
    """Terrain in which every base can reach every other one."""
    spawns = pick_spawns(rng)
    grid = terrain(rng, seed, spawns)
    stairs = place_stairs(rng, grid)
    for _ in range(4):
        T.remove_unreachable(grid, stairs, spawns[0], symmetric=False)
        T.enforce_rules(grid, border=2, symmetric=False)
        stairs = [s for s in stairs if C.stair_error(grid, s) is None]
    reach = T.reachable(grid, stairs, spawns[0])
    land = sum(v for row in C.walkable_grid(grid, stairs) for v in row)
    if not all(s in reach for s in spawns) or len(reach) < 0.97 * land:
        return None
    return grid, stairs, spawns, reach


# Size of what stands on the map, in cells (width, depth): the cells under the sprite. Entities never share
# a cell, so nothing hides or overlaps another. A tree also keeps its crown (the cell above it) free of
# everything but other trees. Gold stones come in six sizes: a big one covers more than 20 cells.
GOLD_SIZE = {0: (1, 1), 1: (1, 1), 2: (2, 1), 3: (3, 2), 4: (4, 4), 5: (6, 5)}
# Free cells between two gold deposits that stand side by side, and how far from its centre a group may reach.
GOLD_GAP = 2
GOLD_SPREAD = 7
TREE_SIZE = (2, 2)
# Rows above its two cells that a tree of each variant still covers (the pines are taller than the oaks).
CROWN_ROWS = {0: 1, 1: 2, 2: 1, 3: 0}
BEAR_SIZE = (3, 3)
BUSH_SIZE = (2, 1)
# The ground of every base (castle, villagers, soldiers), around its spawn cell: nothing else is put there.
BASE_ZONE = (-7, 7, -7, 12)


def rect(c, size):
    """The cells under something whose base cell (bottom, middle) is c."""
    w, h = size
    x0 = c[0] - (w - 1) // 2
    return [(x, y) for y in range(c[1] - h + 1, c[1] + 1) for x in range(x0, x0 + w)]


def objects(rng, seed, grid, stairs, spawns, reach, scale=1.0, wooded=1.0, keep_clear=(), region=None, starts=None,
            reserved=()):
    """Trees, gold, sheep, pigs (entities), bushes and rocks (decorations) and bears.

    scale shrinks the distances of the starting resources, wooded the tree density; nothing is placed within 3
    cells of a stair or 7 cells of a point of keep_clear (river crossings). On maps with separate land masses,
    region maps each cell to its land mass (a player's resources stay on the own one). Nothing is put on the
    cells of reserved.
    Returns the entities, the decorations, the bears (cells) and an empty set.
    """
    stair_cells = T._stair_cell_set(stairs)
    near_stairs = {(x + a, y + b) for x, y in stair_cells for a in range(-3, 4) for b in range(-3, 4)}
    near_stairs |= {(x + a, y + b) for x, y in keep_clear for a in range(-7, 8) for b in range(-7, 8)}
    zone = {(x + dx, y + dy) for x, y in spawns
            for dx in range(BASE_ZONE[0], BASE_ZONE[1] + 1) for dy in range(BASE_ZONE[2], BASE_ZONE[3] + 1)}
    resources, decor, bears = [], [], []
    taken = set(reserved)  # cells under something
    crown = set()       # the cells above every tree: only trees may share them
    under_trees = set() # the cells under trees (a tree's crown may reach over other trees, not over the rest)
    golds = []          # (left, right, top, bottom) cells of every gold

    def gatherable(c):
        """A pawn works a resource from up to two cells beside it, in its base row or the row above, and only
        on its own height level: no land of another level there, or the resource could not be gathered."""
        base = grid[c[1]][c[0]]
        return all(C.height_at(grid, c[0] + a, c[1] + b) in (base, C.WATER) for a in range(-2, 4) for b in (-1, 0))

    def room_for_gold(c, size):
        """Pawns dig gold from its left and right: GOLD_GAP free cells to the next gold on both sides, and
        land of the same height right beside it."""
        cells = rect(c, size)
        left, right, top, bottom = cells[0][0], cells[-1][0], cells[0][1], c[1]
        for l, r, t, b in golds:
            if left <= r + GOLD_GAP and l <= right + GOLD_GAP and top <= b + 1 and t <= bottom + 1:
                return False
        base = grid[c[1]][c[0]]
        beside = (left - 2, left - 1, right + 1, right + 2)
        return all(C.height_at(grid, x, y) in ((base,) if x in (left - 1, right + 1) else (base, C.WATER))
                   for x in beside for y in (bottom - 1, bottom))

    def fits(c, size, tree=False, level=None, crown_rows=0, resource=False, gold=False):
        base = grid[c[1]][c[0]]
        if resource and not gatherable(c):
            return False
        if gold and not room_for_gold(c, size):
            return False
        if tree:
            top = c[1] - size[1] + 1
            x0 = c[0] - (size[0] - 1) // 2
            for y in range(top - crown_rows, top):
                for x in range(x0, x0 + size[0]):
                    if (x, y) in taken and (x, y) not in under_trees:
                        return False
        for cell in rect(c, size):
            x, y = cell
            if not (0 <= x < N and 0 <= y < N) or cell not in reach or cell in near_stairs or cell in taken or cell in zone:
                return False
            if grid[y][x] != base or (level is not None and base != level) or (not tree and cell in crown):
                return False
        return True

    def put(piece, c):
        """Adds a piece ((list or None, kind, size, extra)); returns an undo function."""
        target, kind, size, extra = piece
        cells = rect(c, size)
        taken.update(cells)
        above = []
        if kind == "tree":
            top = cells[0][1]
            above = [(x, y) for x, _ in cells[:size[0]] for y in range(top - CROWN_ROWS[extra["variant"]], top) if (x, y) not in crown]
            crown.update(above)
            under_trees.update(cells)
        record = {"type": kind, "x": c[0], "y": c[1], **extra} if target is not bears else [c[0], c[1]]
        target.append(record)
        area_of_gold = (cells[0][0], cells[-1][0], cells[0][1], c[1])
        if kind == "gold":
            golds.append(area_of_gold)

        def undo():
            target.remove(record)
            if kind == "gold":
                golds.remove(area_of_gold)
            taken.difference_update(cells)
            crown.difference_update(above)
            under_trees.difference_update(cells)
        return undo

    def scatter(centre, spread, home, pieces, level=None):
        """Puts all the pieces (biggest first) on free ground around centre, or none of them."""
        cells = [(centre[0] + a, centre[1] + b) for a in range(-spread, spread + 1) for b in range(-spread, spread + 1)
                 if 0 <= centre[0] + a < N and 0 <= centre[1] + b < N]
        rng.shuffle(cells)
        cells.sort(key=lambda c: dist(c, centre) + rng.random() * spread * 0.8)
        undos = []
        for piece in pieces:
            for c in cells:
                if region is not None and home is not None and region.get(c) != region.get(home):
                    continue
                if fits(c, piece[2], level=level, resource=piece[0] is resources, gold=piece[1] == "gold"):
                    undos.append(put(piece, c))
                    break
            else:
                for undo in reversed(undos):
                    undo()
                return False
        return True

    def gold(variants):
        return [(resources, "gold", GOLD_SIZE[v], {"variant": v}) for v in sorted(variants, key=lambda v: -GOLD_SIZE[v][0] * GOLD_SIZE[v][1])]

    def bushes(n):
        return [(decor, f"bush{rng.randint(1, 4)}", BUSH_SIZE, {}) for _ in range(n)]

    def rocks(n):
        return [(decor, f"rock{rng.randint(1, 4)}", (1, 1), {}) for _ in range(n)]

    def animals(kind, n):
        return [(resources, kind, (1, 1), {}) for _ in range(n)]

    # ---- starting resources: the same amounts for everyone, random places
    for spawn in spawns:
        groups = [("berry", lambda: bushes(7), 3, 8, 12),
                  ("gold", lambda: gold([rng.choice((3, 3, 4)), rng.choice((2, 3)), 2, 1, 1, 0, 0]), GOLD_SPREAD, 12, 17),
                  ("stone", lambda: rocks(5), 2, 13, 19),
                  ("sheep", lambda: animals("sheep", 6), 4, 15, 23), ("sheep", lambda: animals("sheep", 6), 4, 18, 27),
                  ("pig", lambda: animals("pig", 4), 3, 14, 22),
                  ("bear", lambda: [(bears, "bear", BEAR_SIZE, {}) for _ in range(2)], 3, 20, 28)]
        angles = []
        for kind, pieces, spread, near, far in groups:
            for attempt in range(900):
                angle = rng.uniform(0, 2 * math.pi)
                relaxed = attempt > 500
                if not relaxed and any(abs(math.remainder(angle - a, 2 * math.pi)) < 0.6 for a in angles):
                    continue
                r = rng.uniform(near * scale, far * scale + (6 if relaxed else 0))
                c = (round(spawn[0] + r * math.cos(angle)), round(spawn[1] + r * math.sin(angle)))
                if 0 <= c[0] < N and 0 <= c[1] < N and scatter(c, spread + (1 if relaxed else 0), spawn, pieces()):
                    break
            else:
                return None
            angles.append(angle)

    # ---- contested gold and stone, anywhere away from the bases (hill tops are likely spots)
    high = [c for c in reach if grid[c[1]][c[0]] >= 2]
    placed = []
    for attempt in range(round(1500 * area())):
        if len(placed) >= round(11 * area() ** 0.75):
            break
        c = rng.choice(high) if high and rng.random() < 0.45 else (rng.randint(8, N - 9), rng.randint(8, N - 9))
        if c not in reach or any(dist(c, s) < 30 for s in spawns) or any(dist(c, p) < 17 for p in placed):
            continue
        n = rng.randint(3, 6)
        pieces = rocks(n) if rng.random() < 0.25 else gold([rng.choice((2, 3, 3, 4))] + [rng.choice((0, 1, 2)) for _ in range(n - 1)])
        if scatter(c, GOLD_SPREAD if pieces[0][1] == "gold" else 3, None, pieces, level=grid[c[1]][c[0]]):
            placed.append(c)

    # ---- forests: ragged woods of random shape, a few loose trees around them
    wood = T.value_noise(N, N, cell=13, seed=seed * 7 + 4, octaves=3)
    kinds = T.value_noise(N, N, cell=19, seed=seed * 7 + 5, octaves=2)
    ranked = sorted(v for row in wood for v in row)
    dense = ranked[int(len(ranked) * 0.68)]
    fringe = ranked[int(len(ranked) * 0.58)]
    groves = []
    for spawn in spawns:      # one wood close to every base
        for _ in range(300):
            angle, r = rng.uniform(0, 2 * math.pi), rng.uniform(17, 22)
            c = (round(spawn[0] + r * math.cos(angle)), round(spawn[1] + r * math.sin(angle)))
            if 0 <= c[0] < N and 0 <= c[1] < N and c in reach and all(dist(c, s) > 14 for s in spawns):
                groves.append(T.blob_mask(N, N, c[0], c[1], rng.randint(5, 8), rng.randint(4, 7), seed=seed + c[0] * 11 + c[1], wobble=0.35))
                break
    candidates = []
    for y in range(N):
        for x in range(N):
            grove = any(g[y][x] for g in groves)
            # Trees keep their distance, so a cell is chosen more often than the density that comes out.
            p = 0.9 if grove else wooded * (1 if N == SMALL else 0.55) * (0.9 if wood[y][x] > dense else 0.2 if wood[y][x] > fringe else 0.005)
            if rng.random() < p:
                candidates.append((x, y))
    rng.shuffle(candidates)       # in random order, so that the trees do not line up
    for c in candidates:
        if c in reach:
            pine = kinds[c[1]][c[0]] + rng.uniform(-0.08, 0.08) < 0.5
            variant = rng.choice((0, 1) if pine else (2, 3))
            if fits(c, TREE_SIZE, tree=True, crown_rows=CROWN_ROWS[variant], resource=True):
                put((resources, "tree", TREE_SIZE, {"variant": variant, "dx": rng.randint(-7, 7), "dy": rng.randint(-5, 5)}), c)

    # ---- loose sheep and pigs, and decorations
    cells = sorted(reach)
    rng.shuffle(cells)
    wanted = round(14 * area() ** 0.7)
    for c in cells:
        if wanted == 0:
            break
        if all(dist(c, s) > 28 for s in spawns) and fits(c, (1, 1), resource=True):
            put((resources, rng.choice(("sheep", "sheep", "pig")), (1, 1), {}), c)
            wanted -= 1
    for c in cells[:round(1400 * area())]:
        if all(dist(c, s) > 10 for s in spawns) and rng.random() < (0.3 if N == SMALL else 0.12) and fits(c, (1, 1)):
            put((decor, f"bush{rng.randint(1, 4)}" if rng.random() < 0.55 else f"rock{rng.randint(1, 4)}", (1, 1),
                 {"dx": rng.randint(-8, 8), "dy": rng.randint(-8, 8)}), c)
    water = [(x, y) for y in range(1, N - 1) for x in range(1, N - 1)
             if grid[y][x] < 0 and not C.is_cliff_cell(grid, x, y) and not C.is_cliff_cell(grid, x, y + 1)]
    for c in rng.sample(water, min(len(water), round(150 * area() ** 0.6))):
        kind = "duck" if rng.random() < 0.06 else f"water_rock{rng.randint(1, 4)}"
        decor.append({"type": kind, "x": c[0], "y": c[1], "dx": rng.randint(-8, 8), "dy": rng.randint(-8, 8)})
    return resources, decor, bears, set()


# Resource layouts of every map: the game picks one per match (see other_layouts).
LAYOUTS = 4


def other_layouts(seed, decor, grid, stairs, spawns, reach, *more):
    """Layouts 1 .. LAYOUTS - 1 of the resources of a map: {"entities", "bears"} each, made by objects() with
    other random numbers and the same rules. Layout 0 is the one objects() made with the decorations; these keep
    off its bushes and rocks, which are drawn into the map. None if one cannot be made."""
    reserved = set()
    for d in decor:
        if d["type"].startswith("bush"):
            reserved.update(rect((d["x"], d["y"]), BUSH_SIZE))
        elif d["type"].startswith("rock"):
            reserved.add((d["x"], d["y"]))
    layouts = []
    for i in range(1, LAYOUTS):
        for attempt in range(20):
            rng = random.Random(f"{seed}:layout{i}:{attempt}")
            result = objects(rng, seed + 7919 * i + 104729 * attempt, grid, stairs, spawns, reach, *more, reserved=reserved)
            if result:
                layouts.append({"entities": result[0], "bears": result[2]})
                break
        else:
            return None
    return layouts


_STEPS = {}


def step(grid, stairs, c):
    """C.neighbors(), but computing the walkable grid and the stair table once per map."""
    key = id(grid)
    if key not in _STEPS:
        walk = C.walkable_grid(grid, stairs)
        tops = {C.stair_cells(s)["top"]: C.stair_cells(s) for s in stairs}
        _STEPS.clear()
        _STEPS[key] = (walk, tops)
    walk, tops = _STEPS[key]
    if c in tops:
        return [tops[c]["bottom"], tops[c]["upper"]]
    x, y = c
    out = []
    for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
        nx, ny = n
        if not (0 <= nx < N and 0 <= ny < N) or not walk[ny][nx]:
            continue
        if n in tops:
            if c in (tops[n]["bottom"], tops[n]["upper"]):
                out.append(n)
        elif grid[ny][nx] == grid[y][x]:
            out.append(n)
    return out


def generate(seed):
    for attempt in range(60):
        rng = random.Random(f"{seed}:{attempt}")
        made = make_terrain(rng, seed * 1000 + attempt)
        if not made:
            continue
        grid, stairs, spawns, reach = made
        _STEPS.clear()
        result = objects(rng, seed * 1000 + attempt, grid, stairs, spawns, reach)
        if not result:
            continue
        resources, decor, bears, blocked = result
        layouts = other_layouts(seed * 1000 + attempt, decor, grid, stairs, spawns, reach)
        if not layouts:
            continue
        for _ in range(round(rng.randint(8, 16) * k())):
            decor.append({"type": f"cloud{rng.randint(1, 4)}", "x": rng.randrange(N), "y": rng.choice((rng.randrange(0, 5), rng.randrange(N - 4, N)))})
        name = map_name("ngaunhien", seed)
        data = os.path.join(HERE, "maps", name)
        spawn_list = [{"player": i + 1, "x": x, "y": y} for i, (x, y) in enumerate(spawns)]
        C.save_heightmap(data, grid)
        # The entities are not drawn into the map, the game creates them.
        # "resources.json" is written empty: build() draws what it finds there, also a file left by an older run.
        for file, items in (("stairs", stairs), ("spawns", spawn_list), ("entities", resources), ("decor", decor),
                            ("resources", [])):
            C.save_list(data, file + ".json", items)
        with contextlib.redirect_stdout(io.StringIO()):
            build.build(data, name)
        path = os.path.join(C.MAPS_DIR, f"{name}.logic.json")
        with open(path) as f:
            logic = json.load(f)
        logic["entities"] = resources
        logic["bears"] = bears
        logic["layouts"] = layouts
        with open(path, "w") as f:
            json.dump(logic, f, separators=(",", ":"))

        # check the finished map: from base 1 you can walk to every base
        seen, todo = {spawns[0]}, [spawns[0]]
        while todo:
            for n in step(grid, stairs, todo.pop()):
                if n not in seen and logic["walkable"][n[1]][n[0]]:
                    seen.add(n)
                    todo.append(n)
        walkable = sum(sum(row) for row in logic["walkable"])
        if not all(s in seen for s in spawns) or len(seen) < 0.96 * walkable:
            continue
        levels = [sum(v == k for row in grid for v in row) for k in (-1, 0, 1, 2, 3)]
        trees = sum(r["type"] == "tree" for r in resources)
        print(f"{name}: try {attempt + 1}, bases {spawns}, water/0/1/2/3 cells {levels}, stairs {len(stairs)}, "
              f"trees {trees}, reachable {len(seen) / walkable:.1%}")
        return
    raise SystemExit(f"seed {seed}: no valid map")


def arguments(argv):
    """Takes "--size N" out of the command line (and applies it); returns the other arguments."""
    argv = list(argv)
    if "--size" in argv:
        i = argv.index("--size")
        set_size(int(argv[i + 1]))
        del argv[i:i + 2]
    return argv


if __name__ == "__main__":
    for arg in arguments(sys.argv[1:]) or ["1"]:
        generate(int(arg))
