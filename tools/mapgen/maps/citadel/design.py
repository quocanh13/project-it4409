#!/usr/bin/env python3
"""Level design for the "citadel" map (250x250, 1v1, exact left-right mirror symmetry).

Run from the project root:
    python3 tools/mapgen/maps/citadel/design.py

Writes heightmap.txt, stairs.json and spawns.json next to this file. Deterministic (fixed seeds).

Construction: every feature is a mask that is symmetrised first (sym(): the left half, columns
0..124, is copied onto the right half), so painting always produces a mirror-symmetric grid.
Stairs are chosen only on the left half (x <= XMAX) and mirrored with T.mirror_stair.
"""
import math
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
MAPGEN = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, MAPGEN)
import common as C  # noqa: E402
import terrain_tools as T  # noqa: E402

W = H = 250
LEFT_MAX = 124            # columns 0..124 are authoritative
XMAX = 118                # stairs picked on the left half with the upper cell at x <= XMAX
CX, CY = 124.5, 124.5     # map centre
INF = 1e9
S2 = math.sqrt(2.0)
T0 = time.time()


def log(msg=""):
    print(msg, flush=True)


# ---------------------------------------------------------------- mask helpers
def blank(v=False):
    return [[v] * W for _ in range(H)]


def union(*masks):
    return [[any(m[y][x] for m in masks) for x in range(W)] for y in range(H)]


def minus(a, b):
    return [[a[y][x] and not b[y][x] for x in range(W)] for y in range(H)]


def inter(a, b):
    return [[a[y][x] and b[y][x] for x in range(W)] for y in range(H)]


def sym(mask):
    """Left half (x <= LEFT_MAX) kept, right half replaced by its mirror. Result is symmetric."""
    return [[mask[y][x] if x <= LEFT_MAX else mask[y][W - 1 - x] for x in range(W)] for y in range(H)]


def blob(cx, cy, rx, ry, seed, wobble=0.2):
    return T.blob_mask(W, H, cx, cy, rx, ry, seed=seed, wobble=wobble)


def keep_big(mask, min_size):
    """Drops 4-connected components of mask with fewer than min_size cells."""
    seen = set()
    out = blank()
    for y in range(H):
        for x in range(W):
            if not mask[y][x] or (x, y) in seen:
                continue
            comp, stack = [], [(x, y)]
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                comp.append((cx, cy))
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < W and 0 <= ny < H and mask[ny][nx] and (nx, ny) not in seen:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            if len(comp) >= min_size:
                for cx, cy in comp:
                    out[cy][cx] = True
    return out


def fill_holes(mask):
    """Fills 4-connected regions of False that do not touch the map border (enclosed holes)."""
    outside = blank()
    stack = [(x, y) for y in range(H) for x in range(W)
             if (x in (0, W - 1) or y in (0, H - 1)) and not mask[y][x]]
    for x, y in stack:
        outside[y][x] = True
    while stack:
        cx, cy = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < W and 0 <= ny < H and not mask[ny][nx] and not outside[ny][nx]:
                outside[ny][nx] = True
                stack.append((nx, ny))
    return [[mask[y][x] or not outside[y][x] for x in range(W)] for y in range(H)]


def dist_to(mask):
    """Chamfer distance from every cell to the nearest True cell of mask (0 inside mask)."""
    d = [[0.0 if mask[y][x] else INF for x in range(W)] for y in range(H)]
    for y in range(H):
        for x in range(W):
            if d[y][x] == 0.0:
                continue
            best = d[y][x]
            if x > 0:
                best = min(best, d[y][x - 1] + 1)
            if y > 0:
                best = min(best, d[y - 1][x] + 1)
                if x > 0:
                    best = min(best, d[y - 1][x - 1] + S2)
                if x < W - 1:
                    best = min(best, d[y - 1][x + 1] + S2)
            d[y][x] = best
    for y in range(H - 1, -1, -1):
        for x in range(W - 1, -1, -1):
            best = d[y][x]
            if x < W - 1:
                best = min(best, d[y][x + 1] + 1)
            if y < H - 1:
                best = min(best, d[y + 1][x] + 1)
                if x < W - 1:
                    best = min(best, d[y + 1][x + 1] + S2)
                if x > 0:
                    best = min(best, d[y + 1][x - 1] + S2)
            d[y][x] = best
    return d


def erode(mask, k):
    """Cells of mask at least k (cells) away from every cell outside mask."""
    out = dist_to([[not v for v in row] for row in mask])
    return [[mask[y][x] and out[y][x] > k for x in range(W)] for y in range(H)]


def ray_point(mask, angle_deg, outside):
    """First point outside `mask` along the ray from the centre, moved `outside` cells further out."""
    a = math.radians(angle_deg)
    t = 0.0
    while True:
        x, y = int(round(CX + t * math.cos(a))), int(round(CY + t * math.sin(a)))
        if not mask[y][x]:
            break
        t += 0.5
    t += outside
    return CX + t * math.cos(a), CY + t * math.sin(a)


def angle_of(x, y):
    return math.degrees(math.atan2(y - CY, x - CX))


# ---------------------------------------------------------------- terrain design
def island_mask():
    """Irregular round island, ~65% land, with bays and headlands (left half, then symmetrised)."""
    n1 = T.value_noise(W, H, cell=36, seed=101, octaves=3)
    n2 = T.value_noise(W, H, cell=10, seed=102, octaves=2)
    m = blank()
    for y in range(H):
        for x in range(W):
            d = math.hypot((x - CX) / 121.0, (y - CY) / 113.0)
            d += 0.20 * (n1[y][x] - 0.5) + 0.06 * (n2[y][x] - 0.5)
            m[y][x] = d < 1.0
    bays = [blob(48, 52, 13, 10, 201), blob(46, 196, 12, 10, 202), blob(70, 226, 12, 8, 203),
            blob(22, 78, 9, 7, 208), blob(24, 170, 8, 7, 209)]
    m = minus(m, union(*bays))
    heads = [blob(92, 16, 14, 9, 204), blob(10, 150, 6, 10, 205), blob(60, 236, 9, 6, 206),
             blob(20, 62, 8, 7, 210), blob(19, 194, 8, 7, 211)]
    m = union(m, *heads)
    m = union(m, blob(26, 124, 16, 16, 207))          # guaranteed land under the west base
    return sym(m)


def citadel_masks():
    """Level-1 citadel (scalloped, lobed) and level-2 summit + outcrops (all symmetric)."""
    cit = union(
        blob(124.5, 120, 42, 36, 11, 0.22),          # core body
        blob(92, 140, 15, 16, 12, 0.22),             # SW terrace, hangs lower
        blob(78, 112, 10, 13, 13, 0.20),             # W flank lobe
        blob(110, 162, 14, 11, 14, 0.22),            # S lobe
        blob(124.5, 160, 12, 9, 15, 0.20),           # centre-south lobe
        blob(100, 94, 14, 10, 16, 0.20),             # NW lobe
        blob(96, 80, 9, 6, 17, 0.30),                # north lobe (steps the north edge)
        blob(118, 79, 8, 5, 18, 0.30),               # north-centre lobe
        blob(112, 176, 9, 7, 19, 0.30),              # south scallop, reaches 8 rows further
        blob(126, 172, 7, 5, 20, 0.30),              # second south scallop
    )
    notches = union(
        blob(108, 86, 5, 4, 21, 0.30),               # north notch
        blob(116, 93, 4, 4, 22, 0.30),               # north notch 2
    )
    cit = fill_holes(minus(sym(cit), sym(notches)))
    core = erode(cit, 6)
    sblobs = [
        blob(100, 104, 14, 11, 24, 0.40),
        blob(112, 110, 18, 13, 25, 0.40),
        blob(120, 120, 20, 16, 26, 0.40),
        blob(104, 122, 10, 8, 27, 0.40),
        blob(118, 100, 8, 7, 28, 0.40),
        blob(108, 116, 9, 9, 29, 0.40),
        blob(122, 106, 12, 10, 30, 0.40),
    ]
    nb = T.value_noise(W, H, cell=12, seed=31, octaves=2)
    bite = [[nb[y][x] > 0.35 for x in range(W)] for y in range(H)]
    north_part = [[y < 115 for x in range(W)] for y in range(H)]
    # margin >= 4 cells all round, >= 6 on the south side (y >= 115)
    margin_ok = union(erode(cit, 6), inter(erode(cit, 4), north_part))
    # Organic outline: a distance field around the centre pushed in and out by two noise layers
    # (sampled on the left half so the result is mirror-symmetric), instead of a union of big blobs.
    nl = T.value_noise(W, H, cell=16, seed=33, octaves=2)
    ns = T.value_noise(W, H, cell=7, seed=34, octaves=1)

    def in_summit(x, y):
        xl = min(x, W - 1 - x)
        d = math.hypot((xl - 124.5) / 26.0, (y - 114.0) / 19.0)
        return d < 0.80 + (nl[y][xl] - 0.5) * 1.0 + (ns[y][xl] - 0.5) * 0.35

    raw = [[in_summit(x, y) for x in range(W)] for y in range(H)]
    summit = keep_big(inter(inter(raw, sym(bite)), margin_ok), 60)
    outcrops = [
        inter(sym(blob(86, 96, 7, 6, 22, 0.2)), erode(cit, 4)),
        inter(sym(blob(88, 128, 7, 6, 23, 0.2)), erode(cit, 4)),
    ]
    # outcrops must stay separate from the summit (gap of at least 3 cells)
    d_sum = dist_to(summit)
    outcrops = [keep_big([[o[y][x] and d_sum[y][x] > 3 for x in range(W)] for y in range(H)], 30)
                for o in outcrops]
    return cit, summit, outcrops


def outer_masks():
    """Medium plateaus in the north/south outer lands (+ caps) and the west expansion."""
    west_exp = sym(blob(42, 96, 9, 8, 31, 0.18))
    north = [sym(blob(74, 40, 12, 10, 32, 0.2)), sym(blob(104, 30, 10, 7, 33, 0.2))]
    north_caps = [keep_big(inter(sym(blob(74, 37, 7, 5, 34, 0.35)), erode(north[0], 1)), 30)]
    south = [sym(blob(74, 210, 12, 10, 35, 0.2)), sym(blob(104, 222, 10, 7, 36, 0.2))]
    south_caps = [keep_big(inter(sym(blob(74, 207, 7, 5, 37, 0.35)), erode(south[0], 1)), 30)]
    return west_exp, north, north_caps, south, south_caps


def lake_masks(cit):
    """Crescent moats hugging the citadel foot, 5 wide, leaving the ring open."""
    dc = dist_to(cit)
    n = T.value_noise(W, H, cell=8, seed=77, octaves=2)
    lakes = blank()
    for y in range(H):
        for x in range(W):
            if x > LEFT_MAX:
                continue
            a = angle_of(x, y)
            wob = 2.0 * (n[y][x] - 0.5)
            in_nw = -170 <= a <= -125
            in_sw = 125 <= a <= 165
            if (in_nw or in_sw) and 3 + wob <= dc[y][x] <= 9 + wob:
                lakes[y][x] = True
    return sym(lakes)


# ---------------------------------------------------------------- stairs
def up_cell(s):
    return C.stair_cells(s)["upper"]


def cands_in(grid, level, stairs, comp, xmax=XMAX):
    out = []
    for s in T.stair_candidates(grid, level, stairs):
        u = up_cell(s)
        if u in comp and u[0] <= xmax:
            out.append(s)
    return out


def add_pick(stairs, s):
    stairs.append(s)
    m = T.mirror_stair(s, W)
    if m != s:
        stairs.append(m)


def pick(grid, level, comp, stairs, n, target, label):
    """Picks up to n stairs on the left half of one plateau component (spread out if n > 1)."""
    chosen = []
    for i in range(n):
        cands = cands_in(grid, level, stairs, comp)
        if not cands:
            log(f"  [stairs] {label}: no candidate left after {len(chosen)} pick(s)")
            break
        if not chosen:
            s = min(cands, key=lambda c: (up_cell(c)[0] - target[0]) ** 2 + (up_cell(c)[1] - target[1]) ** 2)
        else:
            s = max(cands, key=lambda c: (
                min((up_cell(c)[0] - up_cell(p)[0]) ** 2 + (up_cell(c)[1] - up_cell(p)[1]) ** 2 for p in chosen),
                -((up_cell(c)[0] - target[0]) ** 2 + (up_cell(c)[1] - target[1]) ** 2)))
        chosen.append(s)
        add_pick(stairs, s)
    return chosen


def comps_left(grid, level):
    """Components of height>=level that have at least one cell on the left half."""
    return [c for c in T.plateau_components(grid, level) if min(x for x, _ in c) <= LEFT_MAX]


def comp_at(grid, level, cell):
    for c in T.plateau_components(grid, level):
        if cell in c:
            return c
    raise RuntimeError(f"no level {level} component at {cell}")


# ---------------------------------------------------------------- build
def drop_small_water(grid, min_size=40):
    """Turns enclosed water pools smaller than min_size into ground (removes stray square ponds)."""
    seen = set()
    for y in range(H):
        for x in range(W):
            if grid[y][x] != -1 or (x, y) in seen:
                continue
            comp, stack, touches = [], [(x, y)], False
            seen.add((x, y))
            while stack:
                cx, cy = stack.pop()
                comp.append((cx, cy))
                if cx in (0, W - 1) or cy in (0, H - 1):
                    touches = True
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < W and 0 <= ny < H and grid[ny][nx] == -1 and (nx, ny) not in seen:
                        seen.add((nx, ny))
                        stack.append((nx, ny))
            if not touches and len(comp) < min_size:
                for cx, cy in comp:
                    grid[cy][cx] = 0


def build():
    island = island_mask()
    cit, summit, outcrops = citadel_masks()
    west_exp, north, north_caps, south, south_caps = outer_masks()
    lakes = lake_masks(cit)

    dc = dist_to(cit)
    watch = []
    for ang in (-100, 110):
        wx, wy = ray_point(cit, ang, 11)
        watch.append((wx, wy, blob(round(wx, 1), round(wy, 1), 4.5, 4.5, 40 + len(watch), 0.15)))
    watch_masks = [sym(w[2]) for w in watch]

    grid = T.new_grid(W, H)
    T.paint(grid, island, 0)
    log(f"  island: {sum(1 for y in range(H) for x in range(W) if grid[y][x] == 0)} land cells")
    T.paint(grid, cit, 1, only_where={0})
    for wm in watch_masks:
        T.paint(grid, wm, 1, only_where={0})
    T.paint(grid, west_exp, 1, only_where={0})
    for m in north + south:
        T.paint(grid, m, 1, only_where={0})
    T.paint(grid, summit, 2, only_where={1})
    for o in outcrops:
        T.paint(grid, o, 2, only_where={1})
    for c in north_caps + south_caps:
        T.paint(grid, c, 2, only_where={1})
    T.paint(grid, lakes, -1, only_where={0})

    # outer rim of water, then mirror-consistent repairs
    drop_small_water(grid)
    T.enforce_rules(grid, border=3, symmetric=True)
    return grid, {
        "watch": [(w[0], w[1]) for w in watch],
        "north": north, "south": south,
    }


def spawns_for(grid):
    sx, sy = 26, 124
    return [{"player": 1, "x": sx, "y": sy}, {"player": 2, "x": W - 1 - sx, "y": sy}]


def place_stairs(grid, info):
    stairs = []
    # citadel: level-1 comp that straddles the centre line
    cit_comp = comp_at(grid, 1, (100, 140))
    pick(grid, 1, cit_comp, stairs, 4, (100, 150), "citadel L1")
    # summit: level-2 comp that straddles the centre line
    summit_comp = comp_at(grid, 2, (124, 112))
    pick(grid, 2, summit_comp, stairs, 2, (100, 118), "summit L2")
    # level-2 outcrops, level-1 watch hills, outer plateaus and their caps
    for c in comps_left(grid, 2):
        if c == summit_comp or c == cit_comp:
            continue
        cx = sum(x for x, _ in c) / len(c)
        cy = sum(y for _, y in c) / len(c)
        pick(grid, 2, c, stairs, 1, (cx, cy + 4), f"outcrop L2 @{cx:.0f},{cy:.0f}")
    for c in comps_left(grid, 1):
        if c == cit_comp:
            continue
        cx = sum(x for x, _ in c) / len(c)
        cy = sum(y for _, y in c) / len(c)
        n = 2 if len(c) > 150 else 1
        pick(grid, 1, c, stairs, n, (cx, cy + 4), f"plateau L1 @{cx:.0f},{cy:.0f}")
    return stairs


def repair(grid, stairs, spawns):
    """Same loop as terrain_tools_demo.py: enforce -> drop broken stairs (+mirrors) -> remove unreachable
    -> re-clear spawn squares; repeat until a round changes nothing."""
    sp1 = (spawns[0]["x"], spawns[0]["y"])
    key = lambda s: (s["x"], s["y"], s["side"], s["to"])  # noqa: E731
    for rnd in range(40):
        T.enforce_rules(grid, border=3, symmetric=True)
        reach = T.reachable(grid, stairs, sp1)
        broken = set()
        for s in stairs:
            c = C.stair_cells(s)
            if C.stair_error(grid, s) is not None or not {c["bottom"], c["upper"]} <= reach:
                broken.add(key(s))
        bad = broken | {key(T.mirror_stair({"x": k[0], "y": k[1], "side": k[2], "to": k[3]}, W)) for k in broken}
        stairs = [s for s in stairs if key(s) not in bad]
        n = T.remove_unreachable(grid, stairs, sp1, symmetric=True)
        before = [row[:] for row in grid]
        for sp in spawns:
            T.clear_square(grid, sp["x"], sp["y"], 12, 0)
        cleared = sum(1 for y in range(H) for x in range(W) if before[y][x] != grid[y][x])
        if n or broken or cleared:
            log(f"  repair round {rnd}: dropped {len(broken)} stair(s), remove_unreachable changed {n}, "
                f"spawn squares changed {cleared}")
            continue
        return stairs, rnd + 1
    raise RuntimeError("repair loop did not settle")


def validator_report(data_dir):
    proc = subprocess.run([sys.executable, "-B", os.path.join(MAPGEN, "validate.py"), "--data", data_dir],
                          cwd=os.path.dirname(os.path.dirname(MAPGEN)), capture_output=True, text=True)
    return [ln for ln in proc.stdout.splitlines() if ln.startswith("[")], proc.stdout


def main():
    log("== citadel: build ==")
    grid, info = build()
    spawns = spawns_for(grid)
    for sp in spawns:
        T.clear_square(grid, sp["x"], sp["y"], 12, 0)
    T.enforce_rules(grid, border=3, symmetric=True)
    stairs = place_stairs(grid, info)
    log(f"  stairs before repair: {len(stairs)}")
    stairs, rounds = repair(grid, stairs, spawns)
    log(f"  repair settled after {rounds} round(s)")

    # symmetry and rule self-checks
    assert all(grid[y][x] == grid[y][W - 1 - x] for y in range(H) for x in range(W)), "not symmetric"
    msgs = T.check_terrain(grid, stairs, spawns)
    assert msgs == [], "check_terrain: " + "; ".join(msgs[:6])

    out = HERE
    T.save(out, grid, stairs, spawns)
    log(f"  wrote {out}/heightmap.txt, stairs.json, spawns.json")

    # statistics
    counts = {v: sum(row.count(v) for row in grid) for v in (-1, 0, 1, 2)}
    total = W * H
    land = counts[0] + counts[1] + counts[2]
    log(f"  cells: water {counts[-1]} ({100 * counts[-1] / total:.1f}%), "
        f"h0 {counts[0]}, h1 {counts[1]}, h2 {counts[2]}; land {100 * land / total:.1f}%")
    for L in (1, 2):
        comps = T.plateau_components(grid, L)
        sizes = sorted((len(c) for c in comps), reverse=True)
        log(f"  level {L}: {len(comps)} plateau component(s), sizes {sizes[:12]}")
    log(f"  stairs: {len(stairs)} total ({sum(1 for s in stairs if s['to'] == 1)} to L1, "
        f"{sum(1 for s in stairs if s['to'] == 2)} to L2)")
    lines, text = validator_report(out)
    for ln in lines:
        log("  " + ln)
    for ln in text.splitlines():
        if "shortest" in ln:
            log("  " + ln.strip())
    log(f"  done in {time.time() - T0:.1f} s")
    log("")
    log("ASCII preview:")
    log(T.ascii_preview(grid, stairs, spawns, max_cols=100))


if __name__ == "__main__":
    main()
