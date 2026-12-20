#!/usr/bin/env python3
"""Random 2v2 water maps, 144x144, for naval battles.

    python3 tools/mapgen/water_maps.py songngoi 1 2 3     # rivers crossed by a few fords
    python3 tools/mapgen/water_maps.py quandao 1 2 3      # islands joined by narrow causeways
    python3 tools/mapgen/water_maps.py biengiua 1 2 3     # an inland sea with a strait to the ocean
    python3 tools/mapgen/water_maps.py daorieng 1 2 3     # one island per player, no way across on foot
    python3 tools/mapgen/water_maps.py haiphe 1 2 3       # one shore per team, split by a wide channel
    python3 tools/mapgen/water_maps.py --size 400 haiphe 1   # 400x400: haiphe1_400

In every map all the water is one connected sea (fish can swim anywhere). Every base is near water and
starts with a fleet of six fish. On the first three kinds all four bases can be reached on foot; on
"daorieng" no base can, and on "haiphe" only the team mate's.
"""
import contextlib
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
import game.tools.mapgen.random_map as R  # noqa: E402
import game.tools.mapgen.terrain_tools as T  # noqa: E402

N = R.N             # side of the map, set again from the command line
SIDES = ((1, 0), (-1, 0), (0, 1), (0, -1))


def disc(grid, cx, cy, radius, value):
    r = int(radius) + 1
    for y in range(max(0, int(cy) - r), min(N, int(cy) + r + 1)):
        for x in range(max(0, int(cx) - r), min(N, int(cx) + r + 1)):
            if math.hypot(x - cx, y - cy) <= radius:
                grid[y][x] = value


def meander(rng, start, end, bend):
    """Points of a winding line from start to end, about one per cell."""
    length = R.dist(start, end)
    steps = max(2, int(length))
    nx, ny = -(end[1] - start[1]) / length, (end[0] - start[0]) / length
    waves = [(rng.uniform(0.4, 1.0) * bend / k, k * rng.uniform(0.7, 1.4), rng.uniform(0, 6.3)) for k in (1, 2, 4)]
    points = []
    for i in range(steps + 1):
        t = i / steps
        off = sum(a * math.sin(f * t * 2 * math.pi + p) for a, f, p in waves) * math.sin(math.pi * t)
        points.append((start[0] + (end[0] - start[0]) * t + nx * off, start[1] + (end[1] - start[1]) * t + ny * off))
    return points


def river(rng, grid, start, end, width, bend=9, value=C.WATER):
    points = meander(rng, start, end, bend)
    phase = rng.uniform(0, 6.3)
    for i, (x, y) in enumerate(points):
        disc(grid, x, y, width + math.sin(i / 7 + phase) * 0.9, value)
    return points


def ocean_ring(rng, grid, seed, base, vary):
    coast = T.value_noise(N, N, cell=round(22 * R.k() ** 0.5), seed=seed + 1, octaves=3)
    for y in range(N):
        for x in range(N):
            if min(x, y, N - 1 - x, N - 1 - y) < base + coast[y][x] ** 2 * vary * R.k() ** 0.5:
                grid[y][x] = C.WATER


# ---------------------------------------------------------------- the three layouts: (grid, spawns, crossings)
def scaled(value):
    """A length of the small map, on this map."""
    return round(value * R.k())


def widened(value):
    """The width of a river or causeway: grows slower than the map."""
    return value * R.k() ** 0.5


def rivers(rng, seed):
    spawns = R.pick_spawns(rng)
    grid = T.new_grid(N, N, 0)
    ocean_ring(rng, grid, seed, 4, 12)
    mx, my = scaled(rng.randint(62, 82)), scaled(rng.randint(62, 82))
    width = widened(rng.uniform(3.2, 4.6))
    off = lambda: scaled(rng.randint(-22, 22))
    arms = [river(rng, grid, (mx, my), end, width, bend=rng.uniform(6, 13) * R.k()) for end in
            ((mx + off(), 0), (N - 1, my + off()), (mx + off(), N - 1), (0, my + off()))]
    disc(grid, mx, my, widened(rng.uniform(8, 14)), C.WATER)          # the lake where the rivers meet
    for _ in range(round(rng.randint(3, 5) * R.k() * 1.5)):  # dead-end side streams
        arm = rng.choice(arms)
        x, y = arm[int(len(arm) * rng.uniform(0.25, 0.7))]
        for _try in range(30):
            angle, length = rng.uniform(0, 6.3), widened(rng.uniform(14, 28))
            end = (x + length * math.cos(angle), y + length * math.sin(angle))
            line = meander(random.Random(1), (x, y), end, 0)
            if all(R.dist(p, s) > 18 for p in line for s in spawns) and all(R.dist(end, p) > 16 for a in arms for p in a):
                river(rng, grid, (x, y), end, widened(rng.uniform(2.2, 3.2)), bend=widened(4))
                break
    # Fords on three of the four arms join the four corners without closing off any water.
    crossings = []
    for arm in rng.sample(arms, 3):
        i = int(len(arm) * rng.uniform(0.34, 0.62))
        x, y = arm[i]
        dx, dy = arm[i + 2][0] - arm[i - 2][0], arm[i + 2][1] - arm[i - 2][1]
        d = math.hypot(dx, dy)
        nx, ny = -dy / d, dx / d
        for t in range(-int(width) - 5, int(width) + 6):
            disc(grid, x + nx * t, y + ny * t, widened(3.4), 0)
        crossings.append((round(x), round(y)))
    return grid, spawns, crossings


def islands(rng, seed):
    spawns = R.pick_spawns(rng)
    low, high = scaled(28), N - 1 - scaled(28)
    spawns = [(min(max(x, low), high), min(max(y, low), high)) for x, y in spawns]
    grid = T.new_grid(N, N, C.WATER)
    centre = (scaled(rng.randint(64, 79)), scaled(rng.randint(64, 79)))
    crossings = []
    for i, (x, y) in enumerate(spawns + [centre]):
        main = scaled(rng.randint(19, 23) if i < 4 else rng.randint(15, 20))
        T.paint(grid, T.blob_mask(N, N, x, y, main, main, seed=seed + i, wobble=0.22), 0)
        for lobe in range(rng.randint(1, 3)):
            angle = rng.uniform(0, 6.3)
            px, py = x + main * 0.7 * math.cos(angle), y + main * 0.7 * math.sin(angle)
            if 14 < px < N - 15 and 14 < py < N - 15 and all(R.dist((px, py), o) > scaled(36) for o in spawns + [centre] if o != (x, y)):
                T.paint(grid, T.blob_mask(N, N, px, py, scaled(rng.randint(7, 11)), scaled(rng.randint(7, 11)), seed=seed + 50 + i * 4 + lobe, wobble=0.3), 0)
    for spawn in spawns:      # a star of causeways: no loop, so the sea stays in one piece
        line = river(rng, grid, spawn, centre, widened(2.8), bend=rng.uniform(2, 7) * R.k(), value=0)
        wet = [p for p in line if R.dist(p, spawn) > scaled(24) and R.dist(p, centre) > scaled(20)]
        if wet:
            crossings.append(tuple(round(v) for v in wet[len(wet) // 2]))
    for y in range(N):
        for x in range(N):
            if min(x, y, N - 1 - x, N - 1 - y) < 5:
                grid[y][x] = C.WATER
    return grid, spawns, crossings


def inland_sea(rng, seed):
    spawns = R.pick_spawns(rng)
    near, far, half = scaled(36), N - 1 - scaled(36), N // 2
    spawns = [(min(x, near) if x < half else max(x, far), min(y, near) if y < half else max(y, far)) for x, y in spawns]
    grid = T.new_grid(N, N, 0)
    ocean_ring(rng, grid, seed, 3, 12)
    cx, cy = scaled(rng.randint(66, 77)), scaled(rng.randint(66, 77))
    T.paint(grid, T.blob_mask(N, N, cx, cy, scaled(rng.randint(24, 30)), scaled(rng.randint(24, 30)), seed=seed, wobble=0.3), C.WATER)
    for i in range(round(rng.randint(4, 7) * R.k())):        # bays reaching towards the shores
        angle = rng.uniform(0, 6.3)
        px, py = cx + scaled(27) * math.cos(angle), cy + scaled(27) * math.sin(angle)
        if all(R.dist((px, py), s) > scaled(26) for s in spawns):
            T.paint(grid, T.blob_mask(N, N, px, py, widened(rng.randint(6, 12)), widened(rng.randint(6, 12)), seed=seed + 9 + i, wobble=0.3), C.WATER)
    # one strait to the ocean, away from the bases
    ends = lambda: (scaled(rng.randint(-8, 8)), scaled(rng.randint(-6, 6)))
    side = rng.choice(((cx + ends()[0], 0), (cx + ends()[0], N - 1), (0, cy + ends()[1]), (N - 1, cy + ends()[1])))
    river(rng, grid, (cx, cy), side, widened(rng.uniform(4.0, 5.5)), bend=6 * R.k())
    return grid, spawns, []


def land_masses(grid):
    """Maps every land cell to the number of the island (4-connected land) it belongs to."""
    mass, count = {}, 0
    for y in range(N):
        for x in range(N):
            if grid[y][x] >= 0 and (x, y) not in mass:
                mass[(x, y)] = count
                todo = [(x, y)]
                while todo:
                    cx, cy = todo.pop()
                    for a, b in SIDES:
                        n = (cx + a, cy + b)
                        if 0 <= n[0] < N and 0 <= n[1] < N and grid[n[1]][n[0]] >= 0 and n not in mass:
                            mass[n] = count
                            todo.append(n)
                count += 1
    return mass


def separate_islands(rng, seed):
    spawns = R.pick_spawns(rng)
    low, high = scaled(28), N - 1 - scaled(28)
    spawns = [(min(max(x, low), high), min(max(y, low), high)) for x, y in spawns]
    grid = T.new_grid(N, N, C.WATER)
    taken = set()          # land painted so far and the channel around it
    gap = round(widened(7))

    def island(mask):
        cells = [(x, y) for y in range(6, N - 6) for x in range(6, N - 6) if mask[y][x] and (x, y) not in taken]
        for x, y in cells:
            grid[y][x] = 0
        painted = set(cells)
        for x, y in cells:
            if all((x + a, y + b) in painted for a, b in SIDES):      # inside: only the cell itself
                taken.add((x, y))
            else:
                taken.update((x + a, y + b) for a in range(-gap, gap + 1) for b in range(-gap, gap + 1))

    for i, (x, y) in enumerate(spawns):
        radius = scaled(rng.randint(21, 25))
        mask = T.blob_mask(N, N, x, y, radius, radius, seed=seed + i, wobble=0.22)
        for lobe in range(rng.randint(0, 2)):
            angle = rng.uniform(0, 6.3)
            extra = T.blob_mask(N, N, x + radius * 0.75 * math.cos(angle), y + radius * 0.75 * math.sin(angle),
                                scaled(rng.randint(8, 12)), scaled(rng.randint(8, 12)), seed=seed + 30 + i * 3 + lobe, wobble=0.3)
            mask = [[a or b for a, b in zip(r, s)] for r, s in zip(mask, extra)]
        island(mask)
    wanted, made = round(rng.randint(3, 7) * R.k()), 0
    for attempt in range(round(300 * R.k())):        # small islands nobody starts on
        if made == wanted:
            break
        x, y, radius = rng.randint(14, N - 15), rng.randint(14, N - 15), round(widened(rng.randint(6, 13)))
        if all((x + a, y + b) not in taken for a in range(-radius, radius + 1, 2) for b in range(-radius, radius + 1, 2)):
            island(T.blob_mask(N, N, x, y, radius, radius, seed=seed + 100 + attempt, wobble=0.3))
            made += 1
    return grid, spawns, []


def two_shores(rng, seed):
    spawns = R.pick_spawns(rng)
    spawns = [(min(x, scaled(38)) if x < N // 2 else max(x, N - 1 - scaled(38)), y) for x, y in spawns]
    grid = T.new_grid(N, N, 0)
    ocean_ring(rng, grid, seed, 3, 12)
    top, bottom = (scaled(rng.randint(56, 88)), 0), (scaled(rng.randint(56, 88)), N - 1)
    line = river(rng, grid, top, bottom, rng.uniform(11, 15) * R.k() ** 0.7, bend=rng.uniform(4, 10) * R.k())
    for _ in range(round(rng.randint(1, 3) * R.k())):       # islets in the channel
        x, y = line[int(len(line) * rng.uniform(0.1, 0.9))]
        disc(grid, x + rng.randint(-2, 2), y, widened(rng.uniform(3.5, 6)), 0)
    for i in range(round(rng.randint(2, 5) * R.area() * 0.6)):       # bays and lakes
        x = rng.choice((scaled(rng.randint(8, 18)), N - 1 - scaled(rng.randint(8, 18)), scaled(rng.randint(48, 56)), scaled(rng.randint(88, 96))))
        y = rng.randint(14, N - 15)
        if all(R.dist((x, y), s) > scaled(24) for s in spawns):
            T.paint(grid, T.blob_mask(N, N, x, y, widened(rng.randint(5, 10)), widened(rng.randint(5, 10)), seed=seed + 9 + i, wobble=0.3), C.WATER)
    return grid, spawns, []


STYLES = {
    #            layout      hills  resource distance  tree density
    "songngoi": (rivers,     0.16,  1.0,               0.75),
    "quandao":  (islands,    0.10,  0.75,              0.45),
    "biengiua": (inland_sea, 0.18,  0.95,              0.8),
    "daorieng": (separate_islands, 0.14, 0.75,         0.5),
    "haiphe":   (two_shores, 0.18,  0.9,               0.7),
}
# Maps whose bases are on different land masses: the masses (by player) each of these needs.
SPLIT = {"daorieng": (0, 1, 2, 3), "haiphe": (0, 0, 1, 1)}


def fill_closed_water(grid):
    """Turns ponds that are not part of the sea into land, so that fish can swim to every water cell."""
    for region in water_regions(grid)[1:]:
        for x, y in region:
            grid[y][x] = 0


def add_hills(rng, grid, seed, spawns, crossings, share):
    relief = T.value_noise(N, N, cell=round(18 * R.k() ** 0.5), seed=seed + 2, octaves=3)
    ranked = sorted(v for row in relief for v in row)
    t1, t2, t3 = (ranked[int(len(ranked) * (1 - share * k))] for k in (1.4, 0.6, 0.15))
    wet = [(x, y) for y in range(N) for x in range(N) if grid[y][x] < 0]
    near_water = {(x + a, y + b) for x, y in wet for a in range(-3, 4) for b in range(-3, 4)}
    for y in range(N):
        for x in range(N):
            if grid[y][x] == 0 and (x, y) not in near_water and all(R.dist((x, y), c) > 8 for c in crossings):
                v = relief[y][x]
                grid[y][x] = 3 if v > t3 else 2 if v > t2 else 1 if v > t1 else 0
    for sx, sy in spawns:
        T.paint(grid, T.blob_mask(N, N, sx, sy, R.BASE_RADIUS + 1, R.BASE_RADIUS + 1, seed=seed + sx * 3 + sy, wobble=0.18), 0, only_where={0, 1, 2, 3})
        T.clear_square(grid, sx, sy, 8, 0)


def water_regions(grid):
    seen, regions = set(), []
    for y in range(N):
        for x in range(N):
            if grid[y][x] < 0 and (x, y) not in seen:
                region, todo = {(x, y)}, [(x, y)]
                seen.add((x, y))
                while todo:
                    cx, cy = todo.pop()
                    for a, b in SIDES:
                        n = (cx + a, cy + b)
                        if 0 <= n[0] < N and 0 <= n[1] < N and grid[n[1]][n[0]] < 0 and n not in seen:
                            seen.add(n)
                            region.add(n)
                            todo.append(n)
                regions.append(region)
    return sorted(regions, key=len, reverse=True)


def fleets(rng, sea, spawns):
    """Six fish per player on open water near the base, or None if a base is too far from water."""
    deep = [c for c in sea if 3 <= c[0] < N - 3 and 3 <= c[1] < N - 3
            and all((c[0] + a, c[1] + b) in sea for a in range(-1, 2) for b in range(-1, 2))]
    taken, fish = [], []
    for player, spawn in enumerate(spawns, 1):
        near = sorted(deep, key=lambda c: R.dist(c, spawn))
        if not near or R.dist(near[0], spawn) > scaled(34):
            return None
        mine = []
        for c in near:
            if len(mine) == 6:
                break
            if all(R.dist(c, t) >= 3 for t in taken):
                taken.append(c)
                mine.append(c)
        if len(mine) < 6:
            return None
        for i, (x, y) in enumerate(mine):
            fish.append([x, y, player, ("harpoon", "paddle", "bomb")[i % 3]])
    return fish


def flood(grid, stairs, starts, walkable=None):
    """Cells that can be walked to from any of the starts."""
    seen, todo = set(starts), list(starts)
    while todo:
        for n in R.step(grid, stairs, todo.pop()):
            if n not in seen and (walkable is None or walkable[n[1]][n[0]]):
                seen.add(n)
                todo.append(n)
    return seen


def split_connectivity(grid, stairs, spawns, groups):
    """For maps with separate land masses. Lowers hills nobody could climb, checks that the bases share a
    land mass exactly when `groups` says so, and returns (stairs, reachable cells, land mass per cell,
    one start cell per land mass), or None."""
    for _ in range(12):
        mass = land_masses(grid)
        homes = [mass.get(s) for s in spawns]
        if None in homes or any((homes[i] == homes[j]) != (groups[i] == groups[j]) for i in range(4) for j in range(4)):
            return None
        walk = C.walkable_grid(grid, stairs)
        starts = {}
        for s in spawns:
            starts.setdefault(mass[s], s)
        for (x, y), number in sorted(mass.items()):
            if number not in starts and grid[y][x] == 0 and walk[y][x]:
                starts[number] = (x, y)
        R._STEPS.clear()
        reach = flood(grid, stairs, list(starts.values()))
        lost = [(x, y) for y in range(N) for x in range(N) if walk[y][x] and (x, y) not in reach and grid[y][x] > 0]
        if not lost:
            land = sum(map(sum, walk))
            return (stairs, reach, mass, list(starts.values())) if len(reach) >= 0.97 * land else None
        for x, y in lost:
            grid[y][x] -= 1
        try:
            T.enforce_rules(grid, border=2, symmetric=False)
        except RuntimeError:
            return None
        stairs = [s for s in stairs if C.stair_error(grid, s) is None]
    return None


def generate(style, number):
    layout, hill_share, scale, wooded = STYLES[style]
    name = R.map_name(style, number)
    for attempt in range(80):
        rng = random.Random(f"{name}:{attempt}")
        seed = sum(map(ord, style)) * 10000 + number * 100 + attempt
        grid, spawns, crossings = layout(rng, seed)
        if N != R.SMALL:
            fill_closed_water(grid)
        add_hills(rng, grid, seed, spawns, crossings, hill_share)
        try:
            T.enforce_rules(grid, border=2, symmetric=False)
        except RuntimeError:
            continue
        stairs = R.place_stairs(rng, grid)
        mass, starts = None, [spawns[0]]
        if style in SPLIT:
            found = split_connectivity(grid, stairs, spawns, SPLIT[style])
            if not found:
                continue
            stairs, reach, mass, starts = found
        else:
            for _ in range(4):
                if not C.walkable_grid(grid, stairs)[spawns[0][1]][spawns[0][0]]:
                    break
                T.remove_unreachable(grid, stairs, spawns[0], symmetric=False)
                T.enforce_rules(grid, border=2, symmetric=False)
                stairs = [s for s in stairs if C.stair_error(grid, s) is None]
            reach = T.reachable(grid, stairs, spawns[0])
            land = sum(v for row in C.walkable_grid(grid, stairs) for v in row)
            if not all(s in reach for s in spawns) or len(reach) < 0.97 * land:
                continue
        regions = water_regions(grid)
        water = sum(map(len, regions))
        if len(regions[0]) < 0.985 * water:      # a crossing or a filled gap cut the sea apart
            continue
        fish = fleets(rng, regions[0], spawns)
        if not fish:
            continue
        R._STEPS.clear()
        result = R.objects(rng, seed, grid, stairs, spawns, reach, scale, wooded, crossings, mass, starts)
        if not result:
            continue
        resources, decor, bears, _ = result
        layouts = R.other_layouts(seed, decor, grid, stairs, spawns, reach, scale, wooded, crossings, mass, starts)
        if not layouts:
            continue
        for _ in range(round(rng.randint(6, 12) * R.k())):
            decor.append({"type": f"cloud{rng.randint(1, 4)}", "x": rng.randrange(N), "y": rng.choice((rng.randrange(0, 5), rng.randrange(N - 4, N)))})

        data = os.path.join(HERE, "maps", name)
        spawn_list = [{"player": i + 1, "x": x, "y": y} for i, (x, y) in enumerate(spawns)]
        C.save_heightmap(data, grid)
        # "resources.json" is written empty: build() draws what it finds there, also a file left by an older run.
        for file, items in (("stairs", stairs), ("spawns", spawn_list), ("entities", resources), ("decor", decor),
                            ("resources", [])):
            C.save_list(data, file + ".json", items)
        with contextlib.redirect_stdout(io.StringIO()):
            build.build(data, name)
        path = os.path.join(C.MAPS_DIR, f"{name}.logic.json")
        with open(path) as f:
            logic = json.load(f)
        logic["entities"], logic["bears"], logic["fish"] = resources, bears, fish
        logic["layouts"] = layouts
        seen = flood(grid, stairs, starts, logic["walkable"])
        walkable = sum(map(sum, logic["walkable"]))
        if len(seen) < 0.95 * walkable:
            continue
        # Which bases can walk to which: exactly the ones on the same land mass.
        own = [flood(grid, stairs, [s], logic["walkable"]) for s in spawns]
        groups = SPLIT.get(style, (0, 0, 0, 0))
        if any((spawns[j] in own[i]) != (groups[i] == groups[j]) for i in range(4) for j in range(4)):
            continue
        with open(path, "w") as f:
            json.dump(logic, f, separators=(",", ":"))
        walk = " ".join("".join("x" if s in o else "." for s in spawns) for o in own)
        print(f"{name}: try {attempt + 1}, walk [{walk}], islands {len(set(mass.values())) if mass else '-'}, water {water / N / N:.0%} (one sea {len(regions[0]) / water:.1%}), "
              f"crossings {len(crossings)}, land reachable {len(seen) / walkable:.1%}", flush=True)
        return
    print(f"{name}: no valid map", flush=True)


if __name__ == "__main__":
    args = R.arguments(sys.argv[1:])
    N = R.N
    for arg in args[1:] or ["1"]:
        generate(args[0] if args else "songngoi", int(arg))
