#!/usr/bin/env python3
"""Level design for the 250x250 "delta" map (1 vs 1, river delta). Deterministic (fixed seeds).

Run from the project root:
    python3 tools/mapgen/maps/delta/design.py

Layout (north at the top): a great river enters at the centre of the north edge, runs south as one
channel, splits into two mirrored strands around a central island, pinches twice, and fans out into
south-west and south-east distributaries that reach the sea. Mainland banks are floodplain with
oxbow lakes and marsh ponds. Highlands (level-1 bluffs with level-2 hilltops) sit in the NW and SW.
Channels are unions of discs along sampled centrelines, so they have no straight edges. A ford is a
dry stretch of a channel where its half-width eases to zero over a few rows (cosine falloff).

Only the left half (x <= 124) is authoritative; T.mirror_lr copies it right. Stairs are chosen on
the left half and mirrored with T.mirror_stair.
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
CX = 124.5                       # centre line (x <-> 249 - x)
SPAWN1 = (30, 120)
SPAWN2 = (W - 1 - SPAWN1[0], SPAWN1[1])
SPAWN_HALF = 6                   # 13x13 cleared base square (validator needs 9x9)
SPAWN_OPEN = 12                  # flat ground around each base: 25x25
XMAX_PICK = 116                  # stairs are picked on the left half only
S2 = math.sqrt(2.0)


def log(msg=""):
    print(msg, flush=True)


# ---------------------------------------------------------------- noise
def col_noise(cell, seed):
    """1D noise along y: one column of a value_noise field (length H)."""
    vals = T.value_noise(3, H, cell=cell, seed=seed, octaves=2)
    return [row[1] for row in vals]


NCOAST = T.value_noise(W, H, cell=28, seed=201, octaves=3)    # coast and bluff edges (large)
NFINE = T.value_noise(W, H, cell=9, seed=202, octaves=3)      # ragged edges (small)
NHILL = T.value_noise(W, H, cell=14, seed=203, octaves=2)     # level-2 shaping
NHILL2 = T.value_noise(W, H, cell=22, seed=204, octaves=2)    # which bluffs get a hilltop
NWATER = T.value_noise(W, H, cell=5, seed=205, octaves=2)     # water edge wobble
COL_A = col_noise(30, 311)       # strand separation and anabranch bulge
COL_B = col_noise(20, 312)       # channel widths
NA = T.value_noise(W, H, cell=18, seed=206, octaves=2)    # bluff outline: large lobes
NB = T.value_noise(W, H, cell=7, seed=207, octaves=2)     # bluff outline: small lobes


# ---------------------------------------------------------------- small helpers
def smooth01(v):
    v = min(1.0, max(0.0, v))
    return v * v * (3.0 - 2.0 * v)


def bump(y, c, w):
    return math.exp(-((y - c) / w) ** 2)


def ford(y, centres, a=2.5, b=6.0):
    """0..1 factor: 0 within `a` rows of a ford centre, easing (cosine) to 1 by `b` rows."""
    f = 1.0
    for yf in centres:
        t = abs(y - yf)
        if t <= a:
            g = 0.0
        elif t >= b:
            g = 1.0
        else:
            g = 0.5 - 0.5 * math.cos(math.pi * (t - a) / (b - a))
        f = min(f, g)
    return f


def chamfer(src):
    """Distance from every cell to the nearest True cell of src (1 and sqrt2 steps). 0 on src."""
    INF = 1e9
    d = [[0.0 if src[y][x] else INF for x in range(W)] for y in range(H)]
    for y in range(H):
        for x in range(W):
            if d[y][x] == 0.0:
                continue
            best = d[y][x]
            if x > 0:
                best = min(best, d[y][x - 1] + 1.0)
            if y > 0:
                best = min(best, d[y - 1][x] + 1.0)
                if x > 0:
                    best = min(best, d[y - 1][x - 1] + S2)
                if x < W - 1:
                    best = min(best, d[y - 1][x + 1] + S2)
            d[y][x] = best
    for y in range(H - 1, -1, -1):
        for x in range(W - 1, -1, -1):
            best = d[y][x]
            if x < W - 1:
                best = min(best, d[y][x + 1] + 1.0)
            if y < H - 1:
                best = min(best, d[y + 1][x] + 1.0)
                if x < W - 1:
                    best = min(best, d[y + 1][x + 1] + S2)
                if x > 0:
                    best = min(best, d[y + 1][x - 1] + S2)
            d[y][x] = best
    return d


def mask_from_cells(cells):
    m = [[False] * W for _ in range(H)]
    for x, y in cells:
        m[y][x] = True
    return m


def components(mask):
    """4-connected components of a bool mask, as sets of (x, y)."""
    return T.plateau_components([[1 if v else 0 for v in row] for row in mask], 1)


def noisy_blob(cx, cy, rx, ry, amp=0.35):
    """Ellipse whose radius wanders with two noise fields (no straight edges)."""
    m = [[False] * W for _ in range(H)]
    for y in range(max(0, int(cy - ry * 1.6)), min(H, int(cy + ry * 1.6) + 2)):
        for x in range(max(0, int(cx - rx * 1.6)), min(W, int(cx + rx * 1.6) + 2)):
            d = math.hypot((x - cx) / rx, (y - cy) / ry)
            m[y][x] = d < 1.0 + (NA[y][x] - 0.5) * amp * 1.6 + (NB[y][x] - 0.5) * amp * 0.8
    return m


def pond(cx, cy, r, seed):
    """Round marsh pond (noisy disc, radius r)."""
    m = [[False] * W for _ in range(H)]
    for y in range(max(0, int(cy - r * 1.6)), min(H, int(cy + r * 1.6) + 2)):
        for x in range(max(0, int(cx - r * 1.6)), min(W, int(cx + r * 1.6) + 2)):
            d = math.hypot(x - cx, y - cy) / r
            m[y][x] = d < 1.0 + (NFINE[y][x] - 0.5) * 0.35
    return m


def crescent(cx, cy, R, w, a0, a1, seed):
    """Thick arc (annulus sector) with a wandering radius: an oxbow lake."""
    m = [[False] * W for _ in range(H)]
    rad = R + w + 4
    for y in range(max(0, int(cy - rad)), min(H, int(cy + rad) + 1)):
        for x in range(max(0, int(cx - rad)), min(W, int(cx + rad) + 1)):
            dx, dy = x - cx, y - cy
            r = math.hypot(dx, dy)
            th = math.degrees(math.atan2(dy, dx)) % 360.0
            if not (a0 <= th <= a1):
                continue
            t = math.radians(th)
            rt = R + 1.2 * math.sin(3 * t + seed) + 0.7 * math.sin(5 * t + 2 * seed)
            if abs(r - rt) <= w:
                m[y][x] = True
    return m


def segment_mask(p, q, half_w):
    """Cells within half_w of the segment p-q (a tongue of land)."""
    m = [[False] * W for _ in range(H)]
    (ax, ay), (bx, by) = p, q
    vx, vy = bx - ax, by - ay
    L2 = vx * vx + vy * vy or 1.0
    for y in range(max(0, int(min(ay, by) - half_w - 1)), min(H, int(max(ay, by) + half_w + 2))):
        for x in range(max(0, int(min(ax, bx) - half_w - 1)), min(W, int(max(ax, bx) + half_w + 2))):
            t = max(0.0, min(1.0, ((x - ax) * vx + (y - ay) * vy) / L2))
            d = math.hypot(x - (ax + t * vx), y - (ay + t * vy))
            m[y][x] = d <= half_w
    return m


# ---------------------------------------------------------------- the river system
STRAND_FORDS = [55.0, 94.0, 198.0]   # fords across the two strands (mirrored on the right)
CENTRE_FORDS = [22.0]                # upstream ford across the single north channel
PINCHES = (70.0, 116.0)              # the strands merge here, cutting the central island in pieces
SPLIT_Y = 30.0                       # the north channel splits into two strands below this row

# (y0, y1, bulge, sign): an anabranch leaves a strand at y0 and rejoins it at y1.
# sign -1 bulges west of the strand (left half), +1 bulges east. Each one encloses an island; its
# ford (at the middle row) connects that island to the bank on the far side.
ANABRANCHES = [
    (34.0, 46.0, 6.0, -1),
    (44.0, 72.0, 12.0, -1),
    (78.0, 98.0, 10.0, +1),
    (104.0, 150.0, 22.0, -1),
    (160.0, 204.0, 13.0, +1),
    (170.0, 216.0, 20.0, -1),
]
# delta mouths: extra channels from the cone to the sea, (x0, y0, x1, y1, half_width); mirrored
MOUTHS = [
    (100.0, 206.0, 94.0, 246.0, 2.6),
    (116.0, 214.0, 112.0, 246.0, 2.4),
    (76.0, 224.0, 66.0, 246.0, 2.2),
]


def meander(y):
    """Lateral wander of the strands (cells, amplitude ~8-14): two sines plus 1D noise."""
    m = 9.0 * math.sin(y / 23.0 + 0.3) + 4.5 * math.sin(y / 9.0 + 1.1) + 3.0 * (2.0 * COL_A[int(y)] - 1.0)
    return m * smooth01((y - 30.0) / 15.0) * (1.0 - smooth01((y - 124.0) / 20.0))


def strand_sep(y):
    d = 26.0 + 3.0 * math.sin(y / 13.0 + 0.4) + 2.0 * (2.0 * COL_A[int(y)] - 1.0)
    d -= 19.0 * sum(bump(y, c, 3.2) for c in PINCHES)
    return max(0.0, d) * smooth01((y - 26.0) / 10.0)


def drift(y):
    """Distributaries fan out to the south-west (and mirrored south-east) below y = 128."""
    return 75.0 * max(0.0, (y - 128.0) / 100.0) ** 1.5


def strand_x(y):
    sep = strand_sep(y)
    return CX - sep - drift(y) + meander(y) * smooth01(sep / 14.0)


def strand_hw(y):
    base = 3.3 + 0.9 * (2.0 * COL_B[int(y)] - 1.0) + 1.8 * smooth01((y - 130.0) / 90.0)
    return base * ford(y, STRAND_FORDS)


def centre_hw(y):
    return (4.6 + 1.0 * (2.0 * COL_B[int(y)] - 1.0)) * ford(y, CENTRE_FORDS)


def channel_samples():
    """(x, y, half_width) samples along every channel. Left-right mirrored on the way in."""
    out = []

    def add(x, y, hw):
        if hw < 0.3:
            return
        out.append((x, y, hw))
        out.append((W - 1 - x, y, hw))

    for i in range(int(H * 2)):
        y = i * 0.5
        if y <= SPLIT_Y:
            hw = centre_hw(y)
            if hw >= 0.3:
                out.append((CX, y, hw))          # on the centre line: its own mirror
        if y >= 26.0:
            add(strand_x(y), y, strand_hw(y))    # both strands (left one and its mirror)
    for y0, y1, bulge, sign in ANABRANCHES:
        fy = 0.5 * (y0 + y1)
        for k in range(int(round((y1 - y0) * 2)) + 1):
            y = y0 + 0.5 * k
            s = math.sin(math.pi * (y - y0) / (y1 - y0)) ** 0.8
            s *= 1.0 + 0.2 * (2.0 * COL_A[int(y)] - 1.0)
            x = strand_x(y) + sign * bulge * s
            hw = (2.7 + 0.5 * (2.0 * COL_B[int(y)] - 1.0)) * ford(y, [fy])
            add(x, y, hw)
    for x0, y0, x1, y1, hw in MOUTHS:
        n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
        for k in range(n + 1):
            t = k / n
            add(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, hw)
    return out


def splat(samples):
    """best[y][x] = min over samples of (distance to sample - its half-width): a signed distance
    to the union of discs. Water where best < 0 (plus a wobble)."""
    best = [[1e9] * W for _ in range(H)]
    for px, py, hw in samples:
        rr = hw + 1.5
        x0, x1 = max(0, int(px - rr)), min(W - 1, int(px + rr) + 1)
        y0, y1 = max(0, int(py - rr)), min(H - 1, int(py + rr) + 1)
        for y in range(y0, y1 + 1):
            dy = y - py
            row = best[y]
            for x in range(x0, x1 + 1):
                nd = math.hypot(x - px, dy) - hw
                if nd < row[x]:
                    row[x] = nd
    return best


# ---------------------------------------------------------------- land envelope
AX, BY = 112.0, 110.0


def land_env(x, y):
    """Noisy superellipse: the continent. Outside it is sea."""
    if not (4 <= x <= W - 5 and 4 <= y <= H - 5):
        return False
    u = abs(x - CX) / AX
    v = abs(y - CX) / BY
    d = (u ** 4 + v ** 4) ** 0.25
    return d < 1.0 + (NCOAST[y][x] - 0.5) * 0.24 + (NFINE[y][x] - 0.5) * 0.18


# ---------------------------------------------------------------- pieces
def add_knoll(grid, target, r, seed, label):
    """A small level-1 knoll in the interior of the island nearest to `target`."""
    dw = chamfer([[grid[y][x] == C.WATER for x in range(W)] for y in range(H)])
    tx, ty = target
    best = None
    for y in range(max(0, ty - 9), min(H, ty + 10)):
        for x in range(max(0, tx - 9), min(W, tx + 10)):
            if grid[y][x] != 0 or dw[y][x] < r + 1.5:
                continue
            key = dw[y][x] - 0.15 * math.hypot(x - tx, y - ty)
            if best is None or key > best[0]:
                best = (key, x, y)
    if best is None:
        log(f"  [knoll] {label}: no interior cell near {target}")
        return
    _, cx, cy = best
    T.paint(grid, T.blob_mask(W, H, cx, cy, r, r, seed=seed, wobble=0.15), 1, only_where={0})
    log(f"  [knoll] {label} at ({cx},{cy})")


def sandbar(grid, centre, r, tail_from, seed):
    """A sandbar in the sea, joined to the delta front by a narrow tongue of land."""
    T.paint(grid, T.blob_mask(W, H, centre[0], centre[1], r, r * 0.8, seed=seed, wobble=0.2), 0)
    T.paint(grid, segment_mask(tail_from, centre, 1.6), 0)


def bridge_islands(grid):
    """Every left-half land piece that spawn 1 cannot reach gets a 5-wide land tongue to the main
    landmass (a ford across its channel). Without this, repair would flatten it to water."""
    comps = T.plateau_components(grid, 0)
    main = [c for c in comps if SPAWN1 in c][0]
    main_s = sorted(main)[::3]
    n = 0
    for c in comps:
        if c is main or max(x for x, _ in c) > 124:
            continue
        best = None
        for (x, y) in c:
            for (mx, my) in main_s:
                d = (x - mx) ** 2 + (y - my) ** 2
                if best is None or d < best[0]:
                    best = (d, (x, y), (mx, my))
        T.paint(grid, segment_mask(best[1], best[2], 2.2), 0)
        n += 1
    log(f"  bridged {n} cut-off left-half piece(s) to the main landmass")


def build():
    grid = T.new_grid(W, H)
    for y in range(H):
        for x in range(W):
            if land_env(x, y):
                grid[y][x] = 0

    best = splat(channel_samples())
    water = [[best[y][x] < NWATER[y][x] - 0.5 for x in range(W)] for y in range(H)]
    T.paint(grid, water, C.WATER)
    # each anabranch island gets a land bridge across its anabranch at the bulge (a 5-6 cell ford)
    for y0, y1, bulge, sign in ANABRANCHES:
        fy = 0.5 * (y0 + y1)
        xa = strand_x(fy) + sign * bulge
        T.paint(grid, segment_mask((xa - 6.0, fy), (xa + 6.0, fy), 2.2), 0)
    log(f"  channels painted: {sum(row.count(C.WATER) for row in grid)} water cells")
    bridge_islands(grid)

    # floodplain features on the banks (land only)
    T.paint(grid, crescent(78, 108, 12, 2.4, 150, 300, 1), C.WATER, only_where={0})   # oxbow 1
    T.paint(grid, crescent(62, 170, 12, 2.4, 20, 170, 2), C.WATER, only_where={0})    # oxbow 2
    for i, (cx, cy, r) in enumerate([(54, 150, 3.0), (62, 144, 2.4), (58, 156, 3.2),
                                     (66, 152, 2.2), (52, 160, 2.6)]):
        T.paint(grid, pond(cx, cy, r, 60 + i), C.WATER, only_where={0})

    # level-0 knolls on two of the enclosed islands
    add_knoll(grid, (104, 124), 3.0, 71, "island A2 (west)")
    add_knoll(grid, (88, 190), 3.0, 72, "island A3 (cone west)")

    # highlands: level-1 bluffs and terraces
    nw = noisy_blob(48, 56, 26, 20)
    sw_raw = noisy_blob(40, 196, 24, 20)
    sw = [[sw_raw[y][x] and x < strand_x(y) - 10.0 for x in range(W)] for y in range(H)]
    t2 = noisy_blob(30, 88, 6, 5, amp=0.3)
    lev1 = noisy_blob(68, 116, 9, 3.5, amp=0.4)         # elongated levees (noisy, not straight bars)
    lev2 = noisy_blob(40, 151, 10, 4, amp=0.4)
    hill_c = noisy_blob(CX, 94, 15, 9, amp=0.3)        # central island hill (straddles the centre)
    for m in (nw, sw, t2, lev1, lev2, hill_c):
        T.paint(grid, m, 1, only_where={0})

    # level-2 hilltops: deep inside a bluff (distance field from its outside), not square erosion
    for m, base, amp in ((nw, 5.0, 8.0), (sw, 5.0, 8.0), (hill_c, 3.5, 3.0)):
        dist = chamfer([[not m[y][x] for x in range(W)] for y in range(H)])
        hill = [[m[y][x] and dist[y][x] > base + amp * NHILL[y][x] and NHILL2[y][x] > 0.45
                 for x in range(W)] for y in range(H)]
        keep = set()
        for comp in components(hill):
            if len(comp) >= 40:
                keep |= comp
        T.paint(grid, mask_from_cells(keep), 2, only_where={1})

    # sandbars on the delta front, joined to the cone
    T.paint(grid, segment_mask((86, 222), (80, 244), 2.2), 0)    # spit 1, rooted in the cone
    T.paint(grid, segment_mask((104, 226), (120, 242), 2.0), 0)  # spit 2
    T.paint(grid, T.blob_mask(W, H, 96, 236, 4.0, 3.2, seed=81, wobble=0.2), 0)  # sandbar head

    # bases: flat open ground 25x25
    for sx, sy in (SPAWN1, SPAWN2):
        T.clear_square(grid, sx, sy, SPAWN_OPEN, 0)

    T.mirror_lr(grid)
    T.enforce_rules(grid, border=3, symmetric=True)
    return grid


def island_report(grid, tag):
    """Land components that do not contain spawn 1 (islands and the cut-off pieces)."""
    comps = T.plateau_components(grid, 0)
    isl = sorted((len(c) for c in comps if SPAWN1 not in c), reverse=True)
    log(f"  islands {tag}: {len(isl)} component(s), sizes {isl[:12]}")


def land_report(grid):
    """Land components (any height >= 0) that spawn 1 cannot walk to without stairs."""
    comps = T.plateau_components(grid, 0)
    main = [c for c in comps if SPAWN1 in c]
    cut = [c for c in comps if SPAWN1 not in c]
    sizes = sorted((len(c) for c in cut), reverse=True)
    log(f"  land components: {len(comps)} (main contains spawn 1: {len(main)}); "
        f"cut off from spawn 1 by water: {len(cut)} {sizes[:10]}")


# ---------------------------------------------------------------- stairs
def up_cell(s):
    return C.stair_cells(s)["upper"]


def d2(a, b):
    return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2


def cands_in(grid, level, stairs, comp):
    out = []
    for s in T.stair_candidates(grid, level, stairs):
        u = up_cell(s)
        if u in comp and u[0] <= XMAX_PICK:
            out.append(s)
    return out


def add_pick(stairs, s):
    stairs.append(s)
    m = T.mirror_stair(s, W)
    if m != s:
        stairs.append(m)


def pick(grid, level, comp, stairs, n, target, label):
    """Picks up to n stairs on one plateau component, spread out when n > 1."""
    chosen = []
    for _ in range(n):
        cands = cands_in(grid, level, stairs, comp)
        if not cands:
            log(f"  [stairs] {label}: no candidate left after {len(chosen)} pick(s)")
            break
        if not chosen:
            s = min(cands, key=lambda c: d2(up_cell(c), target))
        else:
            s = max(cands, key=lambda c: (min(d2(up_cell(c), up_cell(p)) for p in chosen),
                                          -d2(up_cell(c), target)))
        chosen.append(s)
        add_pick(stairs, s)
    return chosen


def place_stairs(grid):
    stairs = []
    for level in (1, 2):
        for comp in T.plateau_components(grid, level):
            if min(x for x, _ in comp) > XMAX_PICK:
                continue                       # its mirror is handled with the left one
            xs = [x for x, _ in comp]
            ys = [y for _, y in comp]
            if level == 1:
                n = 3 if len(comp) > 900 else (2 if len(comp) > 250 else 1)
            else:
                n = 2 if len(comp) > 200 else 1
            target = (min(xs) + 0.3 * (max(xs) - min(xs)), max(ys))
            label = f"L{level} comp {len(comp)} @({min(xs)}..{max(xs)},{min(ys)}..{max(ys)})"
            pick(grid, level, comp, stairs, n, target, label)
    return stairs


def repair(grid, stairs, spawns):
    """Same loop as terrain_tools_demo.py: enforce -> drop broken stairs (+mirrors) ->
    remove unreachable -> re-clear spawn squares; repeat until a round changes nothing."""
    sp1 = (spawns[0]["x"], spawns[0]["y"])

    def key(s):
        return (s["x"], s["y"], s["side"], s["to"])

    for rnd in range(60):
        T.enforce_rules(grid, border=3, symmetric=True)
        reach = T.reachable(grid, stairs, sp1)
        broken = set()
        for s in stairs:
            c = C.stair_cells(s)
            if C.stair_error(grid, s) is not None or not {c["bottom"], c["upper"]} <= reach:
                broken.add(key(s))
        bad = broken | {key(T.mirror_stair({"x": k[0], "y": k[1], "side": k[2], "to": k[3]}, W))
                        for k in broken}
        stairs = [s for s in stairs if key(s) not in bad]
        n = T.remove_unreachable(grid, stairs, sp1, symmetric=True)
        before = [row[:] for row in grid]
        for sp in spawns:
            T.clear_square(grid, sp["x"], sp["y"], SPAWN_HALF, 0)
        cleared = sum(1 for y in range(H) for x in range(W) if before[y][x] != grid[y][x])
        if n or broken or cleared:
            log(f"  repair round {rnd}: dropped {len(broken)} stair(s), remove_unreachable changed "
                f"{n} cell(s), spawn squares changed {cleared}")
            continue
        return stairs, rnd + 1
    raise RuntimeError("repair loop did not settle in 60 rounds")


# ---------------------------------------------------------------- report
def stats(grid, stairs, spawns):
    total = W * H
    counts = {v: sum(row.count(v) for row in grid) for v in (-1, 0, 1, 2)}
    land = counts[0] + counts[1] + counts[2]
    log("== stats ==")
    log(f"  cells: water {counts[-1]}, h0 {counts[0]}, h1 {counts[1]}, h2 {counts[2]}")
    log(f"  land {100.0 * land / total:.1f}% of the map (heights >= 0)")
    for level in (1, 2):
        comps = sorted(T.plateau_components(grid, level), key=len, reverse=True)
        log(f"  level {level}: {len(comps)} component(s)")
        for comp in comps:
            n = sum(1 for s in stairs if s["to"] == level and up_cell(s) in comp)
            cx = sum(x for x, _ in comp) // len(comp)
            cy = sum(y for _, y in comp) // len(comp)
            flag = "" if n else "   <-- NO STAIR"
            log(f"    size {len(comp):4d} near ({cx},{cy}): stairs {n}{flag}")
    log(f"  stairs: {len(stairs)} total")
    sp1 = (spawns[0]["x"], spawns[0]["y"])
    sp2 = (spawns[1]["x"], spawns[1]["y"])
    dist, _ = T._bfs(grid, stairs, sp1)
    log(f"  shortest spawn1 -> spawn2 path: {dist.get(sp2, 'UNREACHABLE')} steps")


def main():
    log("== delta: build ==")
    grid = build()
    land_report(grid)
    island_report(grid, "before repair")
    stairs = place_stairs(grid)
    log(f"  stairs before repair: {len(stairs)}")
    spawns = [{"player": 1, "x": SPAWN1[0], "y": SPAWN1[1]},
              {"player": 2, "x": SPAWN2[0], "y": SPAWN2[1]}]
    stairs, rounds = repair(grid, stairs, spawns)
    log(f"  repair settled after {rounds} round(s)")
    island_report(grid, "after repair")
    assert all(grid[y][x] == grid[y][W - 1 - x] for y in range(H) for x in range(W)), "not symmetric"
    msgs = T.check_terrain(grid, stairs, spawns)
    if msgs:
        for m in msgs[:10]:
            log("  check_terrain: " + m[:160])
    assert msgs == [], "check_terrain reported problems"

    T.save(HERE, grid, stairs, spawns)
    log(f"  wrote {HERE}/heightmap.txt, stairs.json, spawns.json")
    stats(grid, stairs, spawns)


if __name__ == "__main__":
    main()
