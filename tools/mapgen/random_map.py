#!/usr/bin/env python3
"""Random 2v2 maps, 144x144: coast, lakes, hills, forests and resources differ with every seed.

    python3 tools/mapgen/random_map.py 1 2 3              # writes public/assets/maps/ngaunhien1.json ...
    python3 tools/mapgen/random_map.py --size 400 1 2     # 400x400: ngaunhien1_400.json ...

Every player gets the same amount of starting resources (7 berry bushes, 7 gold, 5 stone, two herds of
6 sheep, 2 bears, a wood next to the base) at random places.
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
import build  # noqa: E402
import common as C  # noqa: E402
import terrain_tools as T  # noqa: E402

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


def objects(rng, seed, grid, stairs, spawns, reach, scale=1.0, wooded=1.0, keep_clear=(), region=None, starts=None):
    """scale shrinks the distances of the starting resources, wooded the tree density; nothing solid is
    placed within 3 cells of a stair or 7 cells of a point of keep_clear (river crossings).
    On maps with separate land masses, region maps each cell to its land mass (a player's resources stay
    on the own one) and starts holds one cell per land mass, from which paths are kept open."""
    stair_cells = T._stair_cell_set(stairs)
    near_stairs = {(x + a, y + b) for x, y in stair_cells for a in range(-3, 4) for b in range(-3, 4)}
    near_stairs |= {(x + a, y + b) for x, y in keep_clear for a in range(-7, 8) for b in range(-7, 8)}
    resources, decor, bears = [], [], []
    used, blocked = set(), set()

    def free(c, margin=0):
        x, y = c
        if c not in reach or c in near_stairs:
            return False
        return all((x + a, y + b) not in used for a in range(-margin, margin + 1) for b in range(-margin, margin + 1))

    def add(target, kind, c, solid):
        target.append({"type": kind, "x": c[0], "y": c[1]})
        used.add(c)
        if solid:
            blocked.add(c)

    def cluster(centre, count, spread, home):
        """`count` free flat cells scattered around centre, or None."""
        cells = [(centre[0] + a, centre[1] + b) for a in range(-spread, spread + 1) for b in range(-spread, spread + 1)]
        cells = [c for c in cells if free(c) and grid[c[1]][c[0]] == 0
                 and (region is None or region.get(c) == region.get(home))]
        if len(cells) < count:
            return None
        rng.shuffle(cells)
        cells.sort(key=lambda c: dist(c, centre) + rng.random() * spread * 0.8)
        return cells[:count]

    # ---- starting resources: same amounts for everyone, random places
    for spawn in spawns:
        groups = [("berry", 7, 2, 8, 12), ("gold", 7, 2, 12, 17), ("stone", 5, 2, 13, 19),
                  ("sheep", 6, 4, 15, 23), ("sheep", 6, 4, 18, 27), ("bear", 2, 3, 20, 28)]
        angles = []
        for kind, count, spread, near, far in groups:
            for attempt in range(900):
                angle = rng.uniform(0, 2 * math.pi)
                relaxed = attempt > 500
                if not relaxed and any(abs(math.remainder(angle - a, 2 * math.pi)) < 0.6 for a in angles):
                    continue
                r = rng.uniform(near * scale, far * scale + (6 if relaxed else 0))
                c = (round(spawn[0] + r * math.cos(angle)), round(spawn[1] + r * math.sin(angle)))
                cells = cluster(c, count, spread + (1 if relaxed else 0), spawn)
                if cells:
                    break
            else:
                return None
            angles.append(angle)
            for i, cell in enumerate(cells):
                if kind == "berry":
                    add(decor, f"bush{rng.randint(1, 4)}", cell, True)
                elif kind == "gold":
                    add(resources, f"gold_stone{rng.randint(1, 6)}", cell, True)
                elif kind == "stone":
                    add(decor, f"rock{rng.randint(1, 4)}", cell, True)
                elif kind == "sheep":
                    add(resources, "sheep", cell, False)
                else:
                    bears.append(list(cell))
                    used.add(cell)

    # ---- contested gold and stone, anywhere away from the bases (hill tops are likely spots)
    high = [c for c in reach if grid[c[1]][c[0]] >= 2]
    placed = []
    for attempt in range(round(1500 * area())):
        if len(placed) >= round(11 * area() ** 0.75):
            break
        c = rng.choice(high) if high and rng.random() < 0.45 else (rng.randint(8, N - 9), rng.randint(8, N - 9))
        if any(dist(c, s) < 30 for s in spawns) or any(dist(c, p) < 17 for p in placed) or not free(c, 1):
            continue
        level = grid[c[1]][c[0]]
        cells = [(c[0] + a, c[1] + b) for a in range(-2, 3) for b in range(-2, 3)]
        cells = [q for q in cells if free(q) and grid[q[1]][q[0]] == level]
        if len(cells) < 6:
            continue
        stone = rng.random() < 0.25
        for cell in rng.sample(cells, rng.randint(3, 6)):
            add(decor if stone else resources, f"rock{rng.randint(1, 4)}" if stone else f"gold_stone{rng.randint(1, 6)}", cell, True)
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
            angle, r = rng.uniform(0, 2 * math.pi), rng.uniform(15, 19)
            c = (round(spawn[0] + r * math.cos(angle)), round(spawn[1] + r * math.sin(angle)))
            if c in reach and all(dist(c, s) > 13 for s in spawns):
                groves.append(T.blob_mask(N, N, c[0], c[1], rng.randint(5, 8), rng.randint(4, 7), seed=seed + c[0] * 11 + c[1], wobble=0.35))
                break
    for y in range(N):
        for x in range(N):
            c = (x, y)
            grove = any(g[y][x] for g in groves)
            p = 0.62 if grove else wooded * (1 if N == SMALL else 0.7) * (0.62 if wood[y][x] > dense else 0.12 if wood[y][x] > fringe else 0.004)
            if rng.random() >= p or not free(c, 0) or any(dist(c, s) < 12 for s in spawns):
                continue
            if any(dist(c, p_) < 3 for p_ in placed):
                continue
            pine = kinds[y][x] + rng.uniform(-0.08, 0.08) < 0.5
            add(resources, rng.choice(("tree1", "tree2") if pine else ("tree3", "tree4")), c, True)

    open_paths(grid, stairs, spawns, reach, resources, blocked, starts)

    # ---- loose sheep and decorations
    cells = sorted(reach)
    rng.shuffle(cells)
    strays = [c for c in cells if free(c, 1) and all(dist(c, s) > 28 for s in spawns)][:round(14 * area() ** 0.7)]
    for c in strays:
        add(resources, "sheep", c, False)
    for c in cells[:round(1400 * area())]:
        if free(c) and all(dist(c, s) > 10 for s in spawns) and rng.random() < (0.3 if N == SMALL else 0.12):
            add(decor, f"bush{rng.randint(1, 4)}" if rng.random() < 0.55 else f"rock{rng.randint(1, 4)}", c, False)
            decor[-1].update(dx=rng.randint(-8, 8), dy=rng.randint(-8, 8))
    water = [(x, y) for y in range(1, N - 1) for x in range(1, N - 1)
             if grid[y][x] < 0 and not C.is_cliff_cell(grid, x, y) and not C.is_cliff_cell(grid, x, y + 1)]
    for c in rng.sample(water, min(len(water), round(150 * area() ** 0.6))):
        kind = "duck" if rng.random() < 0.06 else f"water_rock{rng.randint(1, 4)}"
        decor.append({"type": kind, "x": c[0], "y": c[1], "dx": rng.randint(-8, 8), "dy": rng.randint(-8, 8)})
    return resources, decor, bears, blocked


def open_paths(grid, stairs, spawns, reach, resources, blocked, starts=None):
    """Fells just enough trees for every base to reach the other bases, and every stair, resource area
    and open region of any size."""
    trees = {(r["x"], r["y"]) for r in resources if r["type"].startswith("tree")}
    for _ in range(25):
        sources = starts or [spawns[0]]
        parent, cost = {c: None for c in sources}, {c: 0 for c in sources}
        queue = sorted((0, c) for c in sources)
        while queue:      # cheapest way to every cell, where passing through a tree costs 60 steps
            d, c = heapq.heappop(queue)
            if d > cost[c]:
                continue
            for n in step(grid, stairs, c):
                if n in blocked and n not in trees:
                    continue
                nd = d + (60 if n in trees else 1)
                if nd < cost.get(n, 1 << 30):
                    cost[n], parent[n] = nd, c
                    heapq.heappush(queue, (nd, n))
        # Cells behind trees: group them into regions and open a way into every region that matters.
        shut = {c for c in reach if c not in blocked and 60 <= cost.get(c, -1)}
        important = set(spawns) | {C.stair_cells(s)["upper"] for s in stairs}
        important |= {(r["x"], r["y"]) for r in resources if r["type"] == "sheep"}
        targets, seen = [], set()
        for start in sorted(shut):
            if start in seen:
                continue
            region, todo = [start], [start]
            seen.add(start)
            while todo:
                x, y = todo.pop()
                for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if n in shut and n not in seen and grid[n[1]][n[0]] == grid[y][x]:
                        seen.add(n)
                        todo.append(n)
                        region.append(n)
            if len(region) >= 12 or important & set(region):
                targets.append(min(region, key=lambda c: cost[c]))
        if not targets:
            return
        felled, walked = set(), set()
        for c in targets:
            while c is not None and c not in walked:
                walked.add(c)
                for t in (c, (c[0] + 1, c[1]), (c[0], c[1] + 1)):      # a path two cells wide
                    if t in trees:
                        felled.add(t)
                c = parent[c]
        if not felled:
            break
        trees -= felled
        blocked -= felled
        resources[:] = [r for r in resources if (r["x"], r["y"]) not in felled]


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
        for _ in range(round(rng.randint(8, 16) * k())):
            decor.append({"type": f"cloud{rng.randint(1, 4)}", "x": rng.randrange(N), "y": rng.choice((rng.randrange(0, 5), rng.randrange(N - 4, N)))})
        name = map_name("ngaunhien", seed)
        data = os.path.join(HERE, "maps", name)
        spawn_list = [{"player": i + 1, "x": x, "y": y} for i, (x, y) in enumerate(spawns)]
        C.save_heightmap(data, grid)
        for file, items in (("stairs", stairs), ("spawns", spawn_list), ("resources", resources), ("decor", decor)):
            C.save_list(data, file + ".json", items)
        with contextlib.redirect_stdout(io.StringIO()):
            build.build(data, name)
        path = os.path.join(C.MAPS_DIR, f"{name}.logic.json")
        with open(path) as f:
            logic = json.load(f)
        for x, y in blocked:
            logic["walkable"][y][x] = 0
        logic["bears"] = bears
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
        trees = sum(r["type"].startswith("tree") for r in resources)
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
