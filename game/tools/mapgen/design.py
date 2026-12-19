#!/usr/bin/env python3
"""Level design for the "Highlands" 1v1 map (60x40, left-right mirror symmetric), version 2.

Run from the project root:   python3 tools/mapgen/design.py

How it works (deterministic: every random choice comes from a fixed seed):
  1. The left half (x 0..29) is painted from star-shaped blobs (ellipses whose radius
     is jittered by a few seeded sine harmonics), then mirrored onto the right half.
  2. A clean-up loop enforces the nesting (summit inside plateau inside land, with a
     land margin), the 2x2 thickness rule for every mask (opening + gap filling) and
     repeats until stable.
  3. Stairs are chosen by search among legal corner cells (common.stair_error plus an
     open approach), per feature, and mirrored.
  4. Checks run and the data files are written only when every check passes.
"""
import math
import os
import random
import sys
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import game.tools.mapgen.common as C  # noqa: E402

W, H = 60, 40
HALF = W // 2  # left half x in [0, 30) is painted, then mirrored
DATA_DIR = os.path.join(HERE, "data")
SPAWN_LEFT = (6, 20)
SPAWN_RIGHT = (W - 1 - SPAWN_LEFT[0], SPAWN_LEFT[1])
SQUARE = 4  # 9x9 spawn square = radius 4


# ---------------------------------------------------------------- shapes
class Blob:
    """Star-shaped blob: ellipse (cx, cy, rx, ry) with a seeded radius jitter."""

    def __init__(self, cx, cy, rx, ry, seed, jit=0.10):
        rng = random.Random(seed)
        self.cx, self.cy, self.rx, self.ry = cx, cy, rx, ry
        self.harm = [(k, jit * rng.uniform(0.5, 1.0), rng.uniform(0, 2 * math.pi)) for k in (2, 3, 4)]

    def inside(self, x, y):
        dx = (x - self.cx) / self.rx
        dy = (y - self.cy) / self.ry
        r = math.hypot(dx, dy)
        if r == 0:
            return True
        th = math.atan2(dy, dx)
        t = 1.0 + sum(a * math.sin(k * th + ph) for k, a, ph in self.harm)
        return r <= t


def union(blobs):
    """Left-half boolean mask (H rows x HALF cols) of the union of blobs."""
    m = [[False] * HALF for _ in range(H)]
    for y in range(H):
        for x in range(HALF):
            m[y][x] = any(b.inside(x, y) for b in blobs)
    return m


def mirror_full(left):
    full = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(HALF):
            full[y][x] = left[y][x]
            full[y][W - 1 - x] = left[y][x]
    return full


def inner(x, y):
    """Interior of the map: the outer 2 cells on every side are water."""
    return 2 <= x < W - 2 and 2 <= y < H - 2


# ---------------------------------------------------------------- layout (left half)
# Coordinates are map cells. The island is a union of blobs; water inlets and ponds are
# subtracted; plateaus are blobs whose cells are then nested inside the land.
LAND_BLOBS = [
    Blob(29.5, 19.5, 25.5, 15.0, seed=1, jit=0.10),   # main body
    Blob(6.0, 20.0, 6.5, 6.5, seed=2, jit=0.04),      # west base (covers the 9x9 spawn square)
    Blob(11.5, 7.5, 5.5, 3.8, seed=3, jit=0.12),      # north-west headland
    Blob(29.5, 4.5, 4.5, 2.6, seed=4, jit=0.06),      # north headland (centre line)
    Blob(20.0, 35.5, 5.0, 2.5, seed=5, jit=0.10),     # south headland
]
WATER_BLOBS = [
    Blob(17.5, 2.0, 2.3, 3.8, seed=6, jit=0.08),      # north inlet (bites into the north lane)
    Blob(12.0, 37.0, 2.4, 3.2, seed=7, jit=0.08),     # south inlet
    Blob(10.0, 9.5, 2.2, 1.5, seed=8, jit=0.20),      # north-west pond
    Blob(29.5, 31.2, 3.4, 1.7, seed=9, jit=0.18),     # south-lane pond (centre)
]
L1_BLOBS = [
    Blob(16.0, 16.0, 4.4, 4.6, seed=21, jit=0.14),    # P1 natural expansion
    Blob(13.4, 13.6, 1.6, 1.5, seed=22, jit=0.10),    # bump on the expansion's north-west
    Blob(29.5, 17.5, 7.0, 6.6, seed=31, jit=0.07),    # centre plateau, main part
    Blob(27.3, 25.5, 1.5, 2.8, seed=32, jit=0.06),    # centre plateau, south-west wing
    Blob(29.5, 6.5, 3.5, 2.0, seed=41, jit=0.08),     # north hill (centre line)
    Blob(26.0, 23.0, 1.6, 1.4, seed=33, jit=0.05),    # lobe on the centre plateau's south-west (stair corner)
]
L2_BLOBS = [
    Blob(29.5, 15.5, 5.0, 3.1, seed=51, jit=0.12),    # summit, off-centre vertically
]


def build_masks():
    land = mirror_full(union(LAND_BLOBS))
    for y in range(H):
        for x in range(W):
            if not inner(x, y):
                land[y][x] = False
    water = mirror_full(union(WATER_BLOBS))
    for y in range(H):
        for x in range(W):
            if water[y][x]:
                land[y][x] = False
    l1 = mirror_full(union(L1_BLOBS))
    l2 = mirror_full(union(L2_BLOBS))
    return land, l1, l2


# ---------------------------------------------------------------- morphology
def full_block_cover(m, val):
    """Cells that lie in a fully-inside 2x2 block whose cells all equal val (in mask m)."""
    cov = [[False] * W for _ in range(H)]
    for y in range(H - 1):
        for x in range(W - 1):
            if m[y][x] == val and m[y][x + 1] == val and m[y + 1][x] == val and m[y + 1][x + 1] == val:
                for cx, cy in ((x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)):
                    cov[cy][cx] = True
    return cov


def erode(m):
    out = [[False] * W for _ in range(H)]
    for y in range(1, H - 1):
        for x in range(1, W - 1):
            out[y][x] = m[y][x] and m[y - 1][x] and m[y + 1][x] and m[y][x - 1] and m[y][x + 1]
    return out


def opening(m):
    """Keep only cells covered by a full 2x2 block of the mask (removes 1-wide tips)."""
    cov = full_block_cover(m, True)
    return [[m[y][x] and cov[y][x] for x in range(W)] for y in range(H)]


def fill_gaps(m, allowed):
    """Cells outside m that no 2x2 block of 'outside' covers become inside m (if allowed)."""
    outside = [[not m[y][x] for x in range(W)] for y in range(H)]
    cov = full_block_cover(outside, True)
    return [[m[y][x] or (outside[y][x] and not cov[y][x] and allowed[y][x]) for x in range(W)]
            for y in range(H)]


def same(a, b):
    return all(a[y][x] == b[y][x] for y in range(H) for x in range(W))


def settle(land, l1, l2):
    """Clean-up loop until stable: nesting, land margin, 2x2 thickness in every mask."""
    for _ in range(80):
        before = ([row[:] for row in land], [row[:] for row in l1], [row[:] for row in l2])
        # land: thickness (remove thin tips, fill thin water gaps), border stays water
        land = opening(land)
        land = fill_gaps(land, [[inner(x, y) for x in range(W)] for y in range(H)])
        land = [[land[y][x] and inner(x, y) for x in range(W)] for y in range(H)]
        # level 1: must sit at least 1 cell inside the land (no water touching plateaus)
        e_land = erode(land)
        l1 = [[l1[y][x] and e_land[y][x] for x in range(W)] for y in range(H)]
        l1 = opening(l1)
        l1 = fill_gaps(l1, e_land)
        l1 = [[l1[y][x] and e_land[y][x] for x in range(W)] for y in range(H)]
        # level 2: must sit at least 1 cell inside level 1
        e_l1 = erode(l1)
        l2 = [[l2[y][x] and e_l1[y][x] for x in range(W)] for y in range(H)]
        l2 = opening(l2)
        l2 = fill_gaps(l2, e_l1)
        l2 = [[l2[y][x] and e_l1[y][x] for x in range(W)] for y in range(H)]
        if same(before[0], land) and same(before[1], l1) and same(before[2], l2):
            break
    return land, l1, l2


def heights_from(land, l1, l2):
    g = [[C.WATER] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if not land[y][x]:
                continue
            g[y][x] = 2 if l2[y][x] else (1 if l1[y][x] else 0)
    return g


# ---------------------------------------------------------------- stairs (search)
def in_square(x, y, sp):
    return abs(x - sp[0]) <= SQUARE and abs(y - sp[1]) <= SQUARE


def approach_cells(bottom, side):
    bx, by = bottom
    d = -1 if side == "left" else 1
    return [(bx + d, by), (bx + 2 * d, by), (bx, by + 1), (bx, by + 2)]


def stair_candidates(grid, walk, level, side):
    """Legal stairs of a level on a given side whose top cell lies on the left half."""
    out = []
    for py in range(H):
        for px in range(W):
            if grid[py][px] != level:
                continue
            tx = px - 1 if side == "left" else px + 1
            if not (0 <= tx < W) or (side == "left" and tx > 27) or (side == "right" and tx < 32):
                continue
            s = {"x": tx, "y": py, "side": side, "to": level}
            if C.stair_error(grid, s) is not None:
                continue
            c = C.stair_cells(s)
            if any(in_square(*cell, SPAWN_LEFT) or in_square(*cell, SPAWN_RIGHT) for cell in c.values()):
                continue
            ok = True
            for ax, ay in approach_cells(c["bottom"], side):
                if not (0 <= ax < W and 0 <= ay < H) or not walk[ay][ax] or grid[ay][ax] != level - 1:
                    ok = False
                    break
            if ok:
                out.append(s)
    return out


def comp_id_map(grid, level):
    """Map cell -> id of its 4-connected plateau component (cells of exactly that height)."""
    ids, n = {}, 0
    for y in range(H):
        for x in range(W):
            if grid[y][x] != level or (x, y) in ids:
                continue
            q = deque([(x, y)])
            ids[(x, y)] = n
            while q:
                cx, cy = q.popleft()
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < W and 0 <= ny < H and grid[ny][nx] == level and (nx, ny) not in ids:
                        ids[(nx, ny)] = n
                        q.append((nx, ny))
            n += 1
    return ids


def pick_stairs(grid):
    """Returns the left-half stairs. Each requirement is satisfied by a search, deterministically."""
    walk = C.walkable_grid(grid, [])
    ids1 = comp_id_map(grid, 1)
    ids2 = comp_id_map(grid, 2)
    chosen = []

    def cands(level, side, comp_cell, ids, min_gap_rows=0):
        target = ids.get(comp_cell)
        return [s for s in stair_candidates(grid, walk, level, side)
                if ids.get(C.stair_cells(s)["upper"]) == target
                and not any(conflict(s, o) for o in chosen)]

    def conflict(a, b):
        ca, cb = C.stair_cells(a), C.stair_cells(b)
        ka = {ca["top"], ca["bottom"], ca["upper"]}
        kb = {cb["top"], cb["bottom"], cb["upper"]}
        return bool(ka & kb)

    # P1 natural expansion: one stair, the bottom-most legal left corner
    c = cands(1, "left", (16, 16), ids1)
    if c:
        chosen.append(max(c, key=lambda s: (s["y"], -s["x"])))
    # north hill: one stair on its left side
    c = cands(1, "left", (29, 6), ids1)
    if c:
        chosen.append(min(c, key=lambda s: (s["y"], s["x"])))
    # centre plateau: two left stairs, at least 3 rows apart (north-west lane and south-west lane)
    c = sorted(cands(1, "left", (25, 20), ids1), key=lambda s: (s["y"], s["x"]))
    if c:
        first = c[0]
        second = [s for s in c if s["y"] - first["y"] >= 3]
        chosen.append(first)
        if second:
            chosen.append(max(second, key=lambda s: s["y"]))
    # summit: one left stair, bottom-most legal corner
    c = cands(2, "left", (29, 15), ids2)
    if c:
        chosen.append(max(c, key=lambda s: (s["y"], -s["x"])))

    left = list(chosen)
    right = [mirror_stair(s) for s in left]
    return left + right


def mirror_stair(s):
    return {"x": W - 1 - s["x"], "y": s["y"],
            "side": "right" if s["side"] == "left" else "left", "to": s["to"]}


def build_spawns():
    return [{"player": 1, "x": SPAWN_LEFT[0], "y": SPAWN_LEFT[1]},
            {"player": 2, "x": SPAWN_RIGHT[0], "y": SPAWN_RIGHT[1]}]


# ---------------------------------------------------------------- analysis helpers
def bbox(cells):
    xs = [c[0] for c in cells]
    ys = [c[1] for c in cells]
    return max(xs) - min(xs) + 1, max(ys) - min(ys) + 1


def reach(grid, stairs, start, allowed=None):
    seen = {start}
    q = deque([start])
    while q:
        x, y = q.popleft()
        for nx, ny in C.neighbors(grid, stairs, x, y):
            if (nx, ny) in seen or (allowed is not None and (nx, ny) not in allowed):
                continue
            seen.add((nx, ny))
            q.append((nx, ny))
    return seen


def max_straight_run(mask_pairs):
    """Longest straight boundary run. mask_pairs: function (x, y) -> side-boundary kind or None.
    Measures runs of consecutive cells along a row (for N/S boundaries) or column (E/W)."""
    best = 0
    for y in range(H):
        run = 0
        for x in range(W):
            run = run + 1 if mask_pairs("ns", x, y) else 0
            best = max(best, run)
    for x in range(W):
        run = 0
        for y in range(H):
            run = run + 1 if mask_pairs("ew", x, y) else 0
            best = max(best, run)
    return best


# ---------------------------------------------------------------- checks
def check_shape(grid, errors):
    if len(grid) != H or any(len(r) != W for r in grid):
        errors.append(f"rows: expected {H} rows of {W} chars")


def check_adjacency(grid, errors):
    bad = []
    for y in range(H):
        for x in range(W):
            for nx, ny in ((x + 1, y), (x, y + 1)):
                if nx < W and ny < H:
                    a, b = grid[y][x], grid[ny][nx]
                    if {a, b} == {-1, 2}:
                        bad.append(((x, y), (nx, ny), "water-2"))
                    elif a != -1 and b != -1 and abs(a - b) > 1:
                        bad.append(((x, y), (nx, ny)))
    if bad:
        errors.append(f"adjacency: {len(bad)} bad pairs, e.g. {bad[:4]}")


def check_thickness(grid, errors):
    for L in (0, 1, 2):
        m = [[grid[y][x] >= L for x in range(W)] for y in range(H)]
        for val in (True, False):
            mm = m if val else [[not v for v in row] for row in m]
            cov = full_block_cover(mm, val)
            bad = [(x, y) for y in range(H) for x in range(W) if mm[y][x] == val and not cov[y][x]]
            if bad:
                errors.append(f"thickness level {L} {'>=' if val else '<'}: {len(bad)} thin cells, e.g. {bad[:4]}")


def check_symmetry(grid, errors):
    bad = [(x, y) for y in range(H) for x in range(W) if grid[y][x] != grid[y][W - 1 - x]]
    if bad:
        errors.append(f"symmetry: {len(bad)} mismatched cells, e.g. {bad[:4]}")


def check_levels_used(grid, errors):
    used = {v for row in grid for v in row}
    for L in (0, 1, 2):
        if L not in used:
            errors.append(f"height level {L} is not used")


def check_stairs(grid, stairs, errors):
    keyset = {(s["x"], s["y"], s["side"], s["to"]) for s in stairs}
    for s in stairs:
        err = C.stair_error(grid, s)
        if err:
            errors.append(f"stair {s}: {err}")
        if (mirror_stair(s)["x"], mirror_stair(s)["y"], mirror_stair(s)["side"], mirror_stair(s)["to"]) not in keyset:
            errors.append(f"stair {s} has no mirror")


def check_plateau_rules(grid, stairs, errors, report):
    ids1 = comp_id_map(grid, 1)
    ids2 = comp_id_map(grid, 2)
    counts = {}
    for s in stairs:
        up = C.stair_cells(s)["upper"]
        ids = ids2 if s["to"] == 2 else ids1
        cid = ids.get(up)
        side = "left" if up[0] < HALF else "right"
        counts[(s["to"], cid, side)] = counts.get((s["to"], cid, side), 0) + 1

    def comp_of(level, cell):
        return (ids1 if level == 1 else ids2).get(cell)

    centre = comp_of(1, (25, 20))
    if centre is None:
        errors.append("centre plateau missing")
    else:
        for side in ("left", "right"):
            n = counts.get((1, centre, side), 0)
            if n < 2:
                errors.append(f"centre plateau has {n} stairs on {side} (need >= 2)")
        cells = [c for c, v in ids1.items() if v == centre]
        report.append(f"centre plateau {len(cells)} cells, bbox {bbox(cells)}")
    summit = comp_of(2, (29, 15))
    if summit is None:
        errors.append("summit missing")
    else:
        for side in ("left", "right"):
            if counts.get((2, summit, side), 0) < 1:
                errors.append(f"summit has no stair on {side}")
        cells = [c for c, v in ids2.items() if v == summit]
        bw, bh = bbox(cells)
        report.append(f"summit {len(cells)} cells, bbox {bw}x{bh}")
        if bw < 8 or bh < 5:
            errors.append(f"summit bbox {bw}x{bh} smaller than 8x5")
    exp1 = comp_of(1, (16, 16))
    if exp1 is None or exp1 == centre:
        errors.append("P1 natural expansion missing or merged with centre")
    else:
        if counts.get((1, exp1, "left"), 0) != 1:
            errors.append(f"P1 expansion has {counts.get((1, exp1, 'left'), 0)} left stairs (need 1)")
        cells = [c for c, v in ids1.items() if v == exp1]
        bw, bh = bbox(cells)
        report.append(f"P1 expansion {len(cells)} cells, bbox {bw}x{bh}")
        if bw < 8 or bh < 6:
            errors.append(f"P1 expansion bbox {bw}x{bh} smaller than 8x6")
    hill = comp_of(1, (29, 6))
    if hill is None or hill == centre:
        errors.append("north hill missing or merged with centre")
    else:
        for side in ("left", "right"):
            if counts.get((1, hill, side), 0) < 1:
                errors.append(f"north hill has no stair on {side}")
        cells = [c for c, v in ids1.items() if v == hill]
        report.append(f"north hill {len(cells)} cells, bbox {bbox(cells)}")


def check_cliff_passage(grid, stairs, errors):
    walk = C.walkable_grid(grid, stairs)
    for y in range(H):
        for x in range(W):
            if C.is_cliff_cell(grid, x, y):
                if not any(y + k < H and walk[y + k][x] for k in (1, 2, 3)):
                    errors.append(f"cliff at {(x, y)} has no walkable cell in the 3 rows below")


def check_spawns(grid, stairs, spawns, errors):
    walk = C.walkable_grid(grid, stairs)
    stair_cells = set()
    for s in stairs:
        c = C.stair_cells(s)
        stair_cells.update(c.values())
    for sp in spawns:
        x, y = sp["x"], sp["y"]
        if grid[y][x] != 0:
            errors.append(f"spawn P{sp['player']} not on height 0")
        for dy in range(-SQUARE, SQUARE + 1):
            for dx in range(-SQUARE, SQUARE + 1):
                cx, cy = x + dx, y + dy
                if not walk[cy][cx] or grid[cy][cx] != 0:
                    errors.append(f"spawn P{sp['player']} square not flat/walkable at {(cx, cy)}")
                    break
                if (cx, cy) in stair_cells:
                    errors.append(f"spawn P{sp['player']} square contains a stair cell {(cx, cy)}")
    if spawns[1]["x"] != W - 1 - spawns[0]["x"]:
        errors.append("spawns are not mirrored")


def check_reachability(grid, stairs, spawns, errors):
    walk = C.walkable_grid(grid, stairs)
    p1 = (spawns[0]["x"], spawns[0]["y"])
    p2 = (spawns[1]["x"], spawns[1]["y"])
    seen = reach(grid, stairs, p1)
    unreached = [(x, y) for y in range(H) for x in range(W) if walk[y][x] and (x, y) not in seen]
    if unreached:
        errors.append(f"{len(unreached)} walkable cells unreachable from P1, e.g. {unreached[:4]}")
    if p2 not in seen:
        errors.append("P2 unreachable from P1")


def check_two_routes(grid, stairs, spawns, errors):
    walk = C.walkable_grid(grid, stairs)
    flat = lambda x, y: walk[y][x] and grid[y][x] == 0  # noqa: E731
    north = {(x, y) for y in range(0, 17) for x in range(W) if flat(x, y)}
    south = {(x, y) for y in range(26, H) for x in range(W) if flat(x, y)}
    p1, p2 = spawns[0], spawns[1]
    if (p2["x"], 15) not in reach(grid, stairs, (p1["x"], 15), north):
        errors.append("no flat-ground route through the north lane")
    if (p2["x"], 26) not in reach(grid, stairs, (p1["x"], 26), south):
        errors.append("no flat-ground route through the south lane")


def straightness(grid, report):
    """Longest straight coast run (land/water boundary) and plateau-edge runs."""
    def coast(kind, x, y):
        if kind == "ns":
            if y + 1 >= H:
                return False
            return (grid[y][x] >= 0) != (grid[y + 1][x] >= 0)
        if x + 1 >= W:
            return False
        return (grid[y][x] >= 0) != (grid[y][x + 1] >= 0)

    def edge1(kind, x, y):
        if kind == "ns":
            if y + 1 >= H:
                return False
            return (grid[y][x] >= 1) != (grid[y + 1][x] >= 1)
        if x + 1 >= W:
            return False
        return (grid[y][x] >= 1) != (grid[y][x + 1] >= 1)

    report.append(f"longest straight coast run: {max_straight_run(coast)} cells")
    report.append(f"longest straight plateau-edge run (level>=1): {max_straight_run(edge1)} cells")


def run_checks(grid, stairs, spawns):
    errors, report = [], []
    checks = [
        ("shape", lambda: check_shape(grid, errors)),
        ("adjacency (water never touches 2)", lambda: check_adjacency(grid, errors)),
        ("thickness >= 2 (all masks)", lambda: check_thickness(grid, errors)),
        ("mirror symmetry", lambda: check_symmetry(grid, errors)),
        ("3 levels used", lambda: check_levels_used(grid, errors)),
        ("stairs valid + mirrored", lambda: check_stairs(grid, stairs, errors)),
        ("plateau counts, summit, expansion, hill", lambda: check_plateau_rules(grid, stairs, errors, report)),
        ("spawn 9x9 flat, no stairs inside", lambda: check_spawns(grid, stairs, spawns, errors)),
        ("cliff passage", lambda: check_cliff_passage(grid, stairs, errors)),
        ("reachability from P1", lambda: check_reachability(grid, stairs, spawns, errors)),
        ("two ground routes", lambda: check_two_routes(grid, stairs, spawns, errors)),
    ]
    results = []
    for name, fn in checks:
        before = len(errors)
        fn()
        results.append((name, len(errors) == before))
    straightness(grid, report)
    return results, errors, report


def preview(grid, stairs, spawns):
    out = [[C.HEIGHT_TO_CHAR[v] for v in row] for row in grid]
    for s in stairs:
        c = C.stair_cells(s)
        out[c["top"][1]][c["top"][0]] = "<" if s["side"] == "left" else ">"
        out[c["bottom"][1]][c["bottom"][0]] = "<" if s["side"] == "left" else ">"
    for sp in spawns:
        out[sp["y"]][sp["x"]] = "A" if sp["player"] == 1 else "B"
    return "\n".join("".join(r) for r in out)


def main():
    land, l1, l2 = build_masks()
    land, l1, l2 = settle(land, l1, l2)
    grid = heights_from(land, l1, l2)
    stairs = pick_stairs(grid)
    spawns = build_spawns()

    print("ASCII (~ water, 0 ground, 1 plateau, 2 summit; < > stairs, A/B spawns):")
    print("   " + "".join(str((x // 10) % 10) for x in range(W)))
    print("   " + "".join(str(x % 10) for x in range(W)))
    for i, line in enumerate(preview(grid, stairs, spawns).split("\n")):
        print(f"{i:2d} {line}")
    print()

    results, errors, report = run_checks(grid, stairs, spawns)
    print("Checks:")
    for name, ok in results:
        print(f"  [{'PASS' if ok else 'FAIL'}] {name}")
    print("Details:")
    for line in report:
        print("  " + line)
    if errors:
        print("\nErrors:")
        for e in errors:
            print("  - " + e)
        print("\nNot writing data files because checks failed.")
        return 1

    counts = {v: sum(row.count(v) for row in grid) for v in (-1, 0, 1, 2)}
    print("\nSummary:")
    print(f"  size: {W}x{H}")
    print(f"  cells per height: water(-1)={counts[-1]} ground(0)={counts[0]} "
          f"plateau(1)={counts[1]} summit(2)={counts[2]}")
    print(f"  stairs: {len(stairs)} (to 1: {sum(1 for s in stairs if s['to'] == 1)}, "
          f"to 2: {sum(1 for s in stairs if s['to'] == 2)})")
    print(f"  spawns: P1={SPAWN_LEFT} P2={SPAWN_RIGHT}")
    C.save_heightmap(DATA_DIR, grid)
    C.save_list(DATA_DIR, "stairs.json", stairs)
    C.save_list(DATA_DIR, "spawns.json", spawns)
    print(f"\nWrote {DATA_DIR}/heightmap.txt, stairs.json, spawns.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
