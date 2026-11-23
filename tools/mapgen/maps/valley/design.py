#!/usr/bin/env python3
"""Level design for the 250x250 "valley" map (continent, 1 vs 1). Deterministic (fixed seeds).

Run from the project root:
    python3 tools/mapgen/maps/valley/design.py

No mask is a rectangle or a single ellipse. Everything is built from:
  - a noisy superellipse continent with wandering coast and bays,
  - two wavy highland bands (noisy centreline + noisy half-thickness + ragged 2D edge noise),
  - winding passes (the band shrinks smoothly to zero around a pass centre that drifts with y),
  - level-2 ridges from a horizontally stretched noise field inside a shrunken band,
  - a winding river with fords, knolls / hill / shelf as unions of wobbly blobs.

Layout (y down, roughly): sea | north coast strip | NORTH BAND (level 1) | VALLEY (height 0, lake
river, knolls, centre hill) | SOUTH BAND (level 1) | south coast strip | sea.

Only the left half (x <= 124) is painted; T.mirror_lr copies it right, so the terrain is exactly
left-right symmetric (x <-> 249 - x). Stairs are chosen on the left half and mirrored.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
MAPGEN = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, MAPGEN)
import common as C  # noqa: E402
import terrain_tools as T  # noqa: E402

W = H = 250
MID_L = 124                      # left half authoritative: x <= 124
VALLEY_MID = 125
SPAWN1 = (22, VALLEY_MID)
SPAWN2 = (W - 1 - SPAWN1[0], SPAWN1[1])
SPAWN_HALF = 6                   # 13x13 cleared base square (validator needs 9x9)
CLEAR_R = 16                     # no river within this radius of a spawn or the centre hill

NORTH_CENTRES = [56, 96, 124]    # pass centres on the left half (124 = the centre line)
SOUTH_CENTRES = [78, 116]        # 2 pass centres on the left half
FORDS = [50, 78, 104]            # river fords (left half)
BAYS = [(16, 62, 10, 6), (18, 188, 10, 6), (60, 226, 12, 4), (96, 22, 12, 4)]

# ---------------------------------------------------------------- noise
N1 = T.value_noise(W, H, cell=28, seed=101, octaves=3)      # coast wander
N2 = T.value_noise(W, H, cell=9, seed=102, octaves=2)       # ragged band edges
ANI = T.value_noise(120, H, cell=12, seed=103, octaves=2)    # stretched 2x in x: index [y][int(x*0.45)]


def row_noise(cell, seed):
    """1D noise along x: one row of a value_noise field (values 0..1, length W)."""
    return T.value_noise(W, 3, cell=cell, seed=seed, octaves=2)[1]


NYC_N = row_noise(30, 111)   # north band centreline
NTH_N = row_noise(30, 112)   # north band half-thickness
NYC_S = row_noise(30, 121)   # south band centreline
NTH_S = row_noise(30, 122)
N_RIVER_Y = row_noise(25, 131)
N_RIVER_W = row_noise(20, 132)


# ---------------------------------------------------------------- mask helpers
def grid_mask(fn):
    return [[bool(fn(x, y)) for x in range(W)] for y in range(H)]


def left_only(mask):
    return [[mask[y][x] and x <= MID_L for x in range(W)] for y in range(H)]


def or_masks(*ms):
    return [[any(m[y][x] for m in ms) for x in range(W)] for y in range(H)]


def and_mask(a, b):
    return [[a[y][x] and b[y][x] for x in range(W)] for y in range(H)]


def erode(mask, r):
    """Cells whose whole (2r+1)^2 neighbourhood is inside mask (outside the map counts as outside)."""
    out = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if not mask[y][x]:
                continue
            ok = True
            for dy in range(-r, r + 1):
                for dx in range(-r, r + 1):
                    nx, ny = x + dx, y + dy
                    if not (0 <= nx < W and 0 <= ny < H) or not mask[ny][nx]:
                        ok = False
                        break
                if not ok:
                    break
            out[y][x] = ok
    return out


def blob(cx, cy, rx, ry, seed):
    return T.blob_mask(W, H, cx, cy, rx, ry, seed=seed, wobble=0.4)


def union_blobs(specs, seed0):
    """Union of several wobbly blobs: specs = [(cx, cy, rx, ry), ...]."""
    out = [[False] * W for _ in range(H)]
    for i, (cx, cy, rx, ry) in enumerate(specs):
        out = or_masks(out, blob(cx, cy, rx, ry, seed0 + i))
    return out


def stair_pair_touches(a, b):
    """True if the two stairs share or are 4-adjacent to a cell of each other."""
    cb = set(C.stair_cells(b).values())
    for (x, y) in C.stair_cells(a).values():
        if (x, y) in cb:
            return True
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (x + dx, y + dy) in cb:
                return True
    return False


# ---------------------------------------------------------------- terrain pieces
def continent_land(x, y):
    """Noisy superellipse: land where the normalised radius is below a noise-wandering threshold."""
    if not (3 <= x <= W - 4 and 3 <= y <= H - 4):
        return False
    u = abs(x - 124.5) / 128.0
    v = abs(y - 124.5) / 108.0
    d = (u ** 4 + v ** 4) ** 0.25
    return d < 1.0 + (N1[y][x] - 0.5) * 0.2


PASS_NOISE = [T.value_noise(H, 3, cell=18, seed=140 + i, octaves=2)[1] for i in range(4)]
N3 = T.value_noise(W, H, cell=20, seed=104, octaves=2)      # big lobes on the band edges


def in_pass(x, y, centres, edge):
    """True inside a winding pass. `edge` = how far (cells) the cell is from the band edge, negative
    outside the band: the pass is 3-4 cells half-wide deep inside and flares open at its two mouths."""
    for i, xp0 in enumerate(centres):
        wander = PASS_NOISE[i % len(PASS_NOISE)][y]
        xp = xp0 + 6.0 * math.sin(y / 9.0 + i * 1.7) + 9.0 * (wander - 0.5)
        half = 3.2 + 1.6 * PASS_NOISE[(i + 2) % len(PASS_NOISE)][y]
        half += 5.0 * max(0.0, min(1.0, (7.0 - edge) / 7.0)) ** 2
        if abs(x - xp) < half:
            return True
    return False


def make_band(yc_fn, th_fn, N2field, centres):
    """Level-1 band (left half) and its shrunken version (6+ cells inside, for level-2 ridges).
    The band outline comes only from noise; passes are corridors carved out of it afterwards."""
    l1 = [[False] * W for _ in range(H)]
    shr = [[False] * W for _ in range(H)]
    for x in range(MID_L + 1):
        yc, th = yc_fn(x), th_fn(x)
        for y in range(H):
            reach = th + (N2field[y][x] - 0.5) * 12.0 + (N3[y][x] - 0.5) * 16.0
            edge = reach - abs(y - yc)
            if edge <= 0.0 or in_pass(x, y, centres, edge):
                continue
            l1[y][x] = True
            if edge > 6.0 and not in_pass(x, y, [c - 5 for c in centres] + [c + 5 for c in centres], 99.0):
                shr[y][x] = True
    return l1, shr


def river_mask():
    """One winding river on the left half: water where |y - yr(x)| < w(x), with fords and a clear zone."""
    water = [[False] * W for _ in range(H)]
    hill = (124, VALLEY_MID)
    for x in range(MID_L + 1):
        yr = 128.0 + 13.0 * math.sin(x / 19.0) + 8.0 * (2.0 * N_RIVER_Y[x] - 1.0)
        w = 1.5 + 3.5 * N_RIVER_W[x]
        dford = min(abs(x - c) for c in FORDS)
        w *= min(1.0, max(0.0, (dford - 3.5) / 3.0))
        for y in range(H):
            if abs(y - yr) >= w:
                continue
            if math.hypot(x - SPAWN1[0], y - SPAWN1[1]) <= CLEAR_R or math.hypot(x - hill[0], y - hill[1]) <= CLEAR_R:
                continue
            water[y][x] = True
    return water


def build_terrain(log):
    g = T.new_grid(W, H)

    # 1. continent: a noisy superellipse; coast wanders by ~12 cells
    T.paint(g, grid_mask(continent_land), 0)

    # 2. bays on the coast (left half; the mirror adds the twins)
    bays = union_blobs([(cx, cy, rx, ry) for cx, cy, rx, ry in BAYS], 400)
    T.paint(g, left_only(bays), -1, only_where={0})

    # 3. the two highland bands, with winding passes and ragged edges
    north_yc = lambda x: 66.0 + 9.0 * (2.0 * NYC_N[x] - 1.0)
    north_th = lambda x: 21.0 + 6.0 * (2.0 * NTH_N[x] - 1.0)
    south_yc = lambda x: 185.0 + 9.0 * (2.0 * NYC_S[x] - 1.0)
    south_th = lambda x: 21.0 + 6.0 * (2.0 * NTH_S[x] - 1.0)
    north_l1, north_shr = make_band(north_yc, north_th, N2, NORTH_CENTRES)
    south_l1, south_shr = make_band(south_yc, south_th, N2, SOUTH_CENTRES)

    # 4. knolls, centre hill (3-5 blobs each) and the base shelves (lobes of the north band)
    knolls = union_blobs([(56, 141, 4, 3), (60, 139, 3, 3), (53, 143, 3, 2)], 500)
    knolls2 = union_blobs([(100, 106, 4, 3), (104, 108, 3, 3), (97, 104, 3, 2)], 510)
    hill = union_blobs([(124, 125, 11, 8), (118, 127, 7, 6), (126, 121, 6, 5), (116, 122, 5, 4)], 520)
    shelf = union_blobs([(34, 96, 9, 7), (30, 90, 8, 6), (40, 92, 7, 6)], 530)
    l1 = or_masks(north_l1, south_l1, knolls, knolls2, hill, shelf)
    T.paint(g, left_only(l1), 1, only_where={0})

    # 5. level-2 ridges: shrunken band AND a horizontally stretched noise peak; plus the hill crown
    ridges = grid_mask(lambda x, y: x <= MID_L and (north_shr[y][x] or south_shr[y][x])
                       and ANI[y][int(x * 0.45)] > 0.52)
    crown = union_blobs([(124, 124, 8, 5), (118, 126, 5, 4), (122, 128, 5, 3)], 540)
    safe = erode(grid_mask(lambda x, y: g[y][x] >= 1), 2)
    T.paint(g, and_mask(left_only(or_masks(ridges, crown)), safe), 2, only_where={1})

    # 6. river with fords (water only over ground)
    T.paint(g, left_only(river_mask()), -1, only_where={0})

    # 7. the bases: flat open ground around each spawn (radius 12)
    for x in range(SPAWN1[0] - 12, SPAWN1[0] + 13):
        for y in range(SPAWN1[1] - 12, SPAWN1[1] + 13):
            if 0 <= x <= MID_L and g[y][x] != 0:
                g[y][x] = 0

    T.mirror_lr(g)
    T.enforce_rules(g, border=3, symmetric=True)
    log("terrain built: continent, bands + passes, bays, knolls, hill, shelves, ridges, river")
    return g


# ---------------------------------------------------------------- stairs
def place_stairs(g, stairs, log):
    """One or more stairs per plateau component, spread along its south edge (left half, mirrored)."""
    for level in (1, 2):
        for comp in T.plateau_components(g, level):
            left = [c for c in comp if c[0] <= MID_L]
            if not left:
                continue                                  # its mirror twin is handled on the left
            edge = [(x, y) for (x, y) in left
                    if g[y][x] == level and (y + 1 >= H or g[y + 1][x] < level)]
            if not edge:
                continue
            xs = [x for x, _ in edge]
            lo, hi = min(xs), max(xs)
            span = hi - lo
            n = max(1, round(span / 18.0)) if span >= 6 else 1
            if len(left) >= 120:
                n = max(n, 2)
            for i in range(n):
                tx = lo + span * (i + 0.5) / n
                near = min(edge, key=lambda c: (abs(c[0] - tx), -c[1]))
                cand = T.nearest_stair(g, level, near, stairs, side=None, component=comp)
                if cand is None:
                    continue
                mir = T.mirror_stair(cand, W)
                pair = [cand] if mir == cand else [cand, mir]
                if any(stair_pair_touches(p, q) for p in pair for q in stairs):
                    continue
                if len(pair) == 2 and stair_pair_touches(cand, mir):
                    continue
                stairs.extend(pair)
    log(f"stairs placed: {len(stairs)}")
    return stairs


# ---------------------------------------------------------------- repair loop
def _key(s):
    return (s["x"], s["y"], s["side"], s["to"])


def _from_key(k):
    return {"x": k[0], "y": k[1], "side": k[2], "to": k[3]}


def repair(g, stairs, spawns, log):
    """enforce_rules -> drop broken stairs (with mirrors) -> remove_unreachable -> re-clear spawns.
    Repeats until a round changes nothing."""
    sp1 = (spawns[0]["x"], spawns[0]["y"])
    for rnd in range(40):
        T.enforce_rules(g, border=3, symmetric=True)
        reach = T.reachable(g, stairs, sp1)
        broken = set()
        for s in stairs:
            c = C.stair_cells(s)
            if C.stair_error(g, s) is not None or not {c["bottom"], c["upper"]} <= reach:
                broken.add(_key(s))
        bad = broken | {_key(T.mirror_stair(_from_key(k), W)) for k in broken}
        stairs = [s for s in stairs if _key(s) not in bad]
        n = T.remove_unreachable(g, stairs, sp1, symmetric=True)
        before = [row[:] for row in g]
        for sp in spawns:
            T.clear_square(g, sp["x"], sp["y"], SPAWN_HALF, 0)
        cleared = sum(1 for y in range(H) for x in range(W) if before[y][x] != g[y][x])
        if n or broken or cleared:
            log(f"  repair round {rnd}: dropped {len(broken)} stair(s), remove_unreachable changed "
                f"{n} cell(s), spawn squares changed {cleared}")
            continue
        return stairs
    raise RuntimeError("repair loop did not settle")


# ---------------------------------------------------------------- main
def main():
    def log(msg=""):
        print(msg, flush=True)

    g = build_terrain(log)
    spawns = [{"player": 1, "x": SPAWN1[0], "y": SPAWN1[1]},
              {"player": 2, "x": SPAWN2[0], "y": SPAWN2[1]}]
    for sp in spawns:
        T.clear_square(g, sp["x"], sp["y"], SPAWN_HALF, 0)

    stairs = place_stairs(g, [], log)
    stairs = repair(g, stairs, spawns, log)

    assert all(g[y][x] == g[y][W - 1 - x] for y in range(H) for x in range(W)), "not symmetric"
    msgs = T.check_terrain(g, stairs, spawns)
    for m in msgs:
        log("check_terrain: " + m[:200])
    assert msgs == [], "check_terrain reports problems"
    T.save(HERE, g, stairs, spawns)

    log("")
    counts = {v: sum(row.count(v) for row in g) for v in (-1, 0, 1, 2)}
    land = counts[0] + counts[1] + counts[2]
    log(f"cells: water {counts[-1]}, h0 {counts[0]}, h1 {counts[1]}, h2 {counts[2]}; "
        f"land {100.0 * land / (W * H):.1f}%")
    comps1 = T.plateau_components(g, 1)
    comps2 = T.plateau_components(g, 2)
    log(f"plateau components: level 1 = {len(comps1)}, level 2 = {len(comps2)}")
    s1 = [s for s in stairs if s["to"] == 1]
    s2 = [s for s in stairs if s["to"] == 2]
    log(f"stairs: {len(stairs)} total (to 1: {len(s1)}, to 2: {len(s2)})")
    for level, comps in ((1, comps1), (2, comps2)):
        served = 0
        for comp in comps:
            ups = {C.stair_cells(s)["upper"] for s in stairs if s["to"] == level}
            if any(u in comp for u in ups):
                served += 1
            else:
                cx = sum(x for x, _ in comp) // len(comp)
                cy = sum(y for _, y in comp) // len(comp)
                log(f"  level {level} component without stairs: {len(comp)} cells near ({cx},{cy})")
        log(f"  level {level}: {served}/{len(comps)} components have a stair")
    dist, _ = T._bfs(g, stairs, SPAWN1, set())
    log(f"shortest spawn1->spawn2 path: {dist.get(SPAWN2)} steps")
    log("")
    log("ASCII preview (~ water, 0/1/2 height, < > stairs, A/B spawns):")
    log(T.ascii_preview(g, stairs, spawns, max_cols=100))
    log("")
    log(f"wrote {HERE}/heightmap.txt, stairs.json, spawns.json")


if __name__ == "__main__":
    main()
