#!/usr/bin/env python3
"""Demo and self-test for terrain_tools.py (uses only the public API).

Usage (from the project root):
    python3 tools/mapgen/terrain_tools_demo.py [--out DIR]

Runs, in order:
  1. self-test: a grid with 1-wide land, 1-wide water, level 2 next to 0, level 2 next to water
     and land on the border; enforce_rules() must fix all of them (checked in memory and with validate.py).
  2. a 250x250 generated island (symmetric), written to DIR/demo (default: scratchpad ttools dir).
  3. a 60x40 generated island, written to DIR/demo60.
Each generated map: timings per stage, check_terrain() result, ASCII preview, then validate.py checks 01-15.
"""
import argparse
import os
import random
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import game.tools.mapgen.common as C  # noqa: E402
import game.tools.mapgen.terrain_tools as T  # noqa: E402

PROJECT_ROOT = os.path.dirname(os.path.dirname(HERE))
VALIDATE = os.path.join(HERE, "validate.py")
DEFAULT_OUT = ("/private/tmp/claude-501/-Users-luuquang-Desktop-project-it4409/"
               "c39d9155-dbbb-4ac7-ae22-40cbeb958212/scratchpad/ttools")


# ---------------------------------------------------------------- self-test
def violation_grid():
    """40x30 land island with five kinds of deliberate violations (see messages below)."""
    w, h = 40, 30
    g = T.new_grid(w, h)
    for y in range(6, 24):                     # solid ground island
        for x in range(6, 34):
            g[y][x] = 0
    for y in range(9, 20):                     # plateau-1 block (thick)
        for x in range(12, 18):
            g[y][x] = 1
    for y in range(8, 21):                     # plateau-1 block with a 1-wide tip
        g[y][26] = 1
    for x in range(8, 30):                     # 1-wide land strip in water (row 28 is outside the island)
        g[28][x] = 0
    for y in range(8, 21):                     # 1-wide water channel through the island
        g[y][15] = -1
    for y in range(11, 13):                    # level 2 next to level 0 (no level-1 between)
        for x in range(24, 26):
            g[y][x] = 2
    for y in range(12, 14):                    # level 2 next to water (island edge at x=5)
        g[y][6] = 2
    g[5][0] = 0                                # land touching the border
    g[5][1] = 0
    return g


def selftest(out_dir, log):
    log("== self-test: enforce_rules on deliberate violations ==")
    g = violation_grid()
    before = T.check_grid(g, border=1)
    log(f"  violations before: {len(before)} message group(s)")
    for m in before:
        log(f"    {m[:110]}")
    t = time.time()
    T.enforce_rules(g, border=2, symmetric=False)
    log(f"  enforce_rules (asymmetric): {time.time() - t:.3f} s")
    errs = T.check_grid(g, border=1)
    assert not errs, f"self-test FAILED, still broken: {errs}"
    assert all(g[0][x] == -1 and g[-1][x] == -1 for x in range(len(g[0]))), "border not water"
    log("  asymmetric result: check_grid clean (02, 03, 04)")

    gs = violation_grid()
    T.mirror_lr(gs)
    T.enforce_rules(gs, border=2, symmetric=True)
    assert not T.check_grid(gs, border=1), "symmetric self-test FAILED"
    assert all(gs[y][x] == gs[y][len(gs[0]) - 1 - x] for y in range(len(gs)) for x in range(len(gs[0]))), \
        "symmetric self-test: result not mirror symmetric"
    log("  symmetric result: check_grid clean and mirror symmetric")

    d = os.path.join(out_dir, "selftest")
    T.save(d, g, [], [])
    log(f"  wrote {d}/heightmap.txt; validator rule lines for it:")
    for line in validator_lines(d, only={2, 3, 4}):
        log("    " + line)
    log("")


# ---------------------------------------------------------------- map generation
def build_map(W, H, seed, log):
    """Generates a symmetric island. Only the left half is painted; it is then mirrored."""
    s = W / 250.0
    stage_t = [time.time()]

    def stage(name):
        now = time.time()
        log(f"  {name:<34s} {now - stage_t[0]:7.2f} s")
        stage_t[0] = now

    grid = T.new_grid(W, H)
    noise = T.value_noise(W, H, cell=max(4, round(45 * s)), seed=seed, octaves=3)
    stage("value_noise (3 octaves)")

    margin = max(3, round(6 * s))
    left = W // 2
    cx, cy = (W - 1) / 2, (H - 1) / 2
    island = [[False] * W for _ in range(H)]
    for y in range(margin, H - margin):
        for x in range(margin, left):
            fall = ((x - cx) / (W / 2)) ** 2 + ((y - cy) / (H / 2)) ** 2
            if noise[y][x] + 0.35 - 0.45 * fall > 0.5:
                island[y][x] = True
    T.paint(grid, island, 0)
    stage("island threshold + paint")

    rng = random.Random(seed)
    land = [(x, y) for y in range(H) for x in range(left) if grid[y][x] == 0]
    left_half = [[x < left for x in range(W)] for _ in range(H)]
    for i in range(max(2, round(6 * s * s * 4))):
        bx, by = rng.choice(land)
        r = rng.uniform(6, 10) * s
        mask = T.blob_mask(W, H, bx, by, r, r * rng.uniform(0.7, 1.0), seed=seed * 100 + i, wobble=0.2)
        mask = [[mask[y][x] and left_half[y][x] for x in range(W)] for y in range(H)]
        T.paint(grid, mask, 1, only_where={0})
    lvl1 = [(x, y) for y in range(H) for x in range(left) if grid[y][x] == 1]
    for i in range(max(1, round(3 * s * s * 4))):
        bx, by = rng.choice(lvl1)
        r = rng.uniform(3, 5) * s
        mask = T.blob_mask(W, H, bx, by, r, r * 0.8, seed=seed * 100 + 50 + i, wobble=0.2)
        mask = [[mask[y][x] and left_half[y][x] for x in range(W)] for y in range(H)]
        T.paint(grid, mask, 2, only_where={1})
    stage("level-1 and level-2 blobs")

    T.mirror_lr(grid)
    T.enforce_rules(grid, border=2, symmetric=True)
    stage("mirror_lr + enforce_rules")

    stairs = []
    for level in (1, 2):
        for comp in T.plateau_components(grid, level):
            if not any(x < left for x, _ in comp):
                continue                                  # its mirror is handled with the left one
            mx = sum(x for x, _ in comp) / len(comp)
            my = sum(y for _, y in comp) / len(comp)
            near = min(comp, key=lambda c: (c[0] - mx) ** 2 + (c[1] - my) ** 2)
            for side in ("left", "right"):
                st = T.nearest_stair(grid, level, near, stairs, side=side, component=comp)
                if st is None:
                    continue
                mir = T.mirror_stair(st, W)
                pair = [st] if st == mir else [st, mir]
                if any(_touch(p, q) for p in pair for q in stairs):
                    continue
                if len(pair) == 2 and _touch(st, mir):
                    continue
                stairs += pair
    stage(f"stairs (nearest_stair, {len(stairs)} total)")

    stair_cells = set()
    for st in stairs:
        stair_cells.update(C.stair_cells(st).values())
    tx, ty = W * 0.2, H / 2
    best = None
    for y in range(margin, H - margin):
        for x in range(margin, left):
            if grid[y][x] != 0 or x < 5 or x > left - 1:
                continue
            d = (x - tx) ** 2 + (y - ty) ** 2
            if best is not None and d >= best[0]:
                continue
            ok = True
            land_n = 0
            for dy in range(-5, 6):
                for dx in range(-5, 6):
                    px, py = x + dx, y + dy
                    if not (0 <= px < W and 0 <= py < H):
                        ok = False
                        break
                    if grid[py][px] >= 1 or (px, py) in stair_cells:
                        ok = False
                        break
                    if abs(dx) <= 4 and abs(dy) <= 4 and grid[py][px] >= 0:
                        land_n += 1
                if not ok:
                    break
            if ok and land_n >= 0.5 * 81:
                best = (d, x, y)
    if best is None:
        raise RuntimeError("no spawn position found")
    sx, sy = best[1], best[2]
    spawns = [{"player": 1, "x": sx, "y": sy}, {"player": 2, "x": W - 1 - sx, "y": sy}]
    for sp in spawns:
        T.clear_square(grid, sp["x"], sp["y"], 4, 0)
    stage("spawns + clear_square(half=4)")

    sp1 = (spawns[0]["x"], spawns[0]["y"])
    # Repair loop. It only ends on a round that changes nothing after enforce_rules, so the final
    # grid, stairs and spawn squares were all checked against each other.
    for rnd in range(30):
        T.enforce_rules(grid, border=2, symmetric=True)
        reach = T.reachable(grid, stairs, sp1)
        broken = set()
        for s in stairs:
            c = C.stair_cells(s)
            if C.stair_error(grid, s) is not None or not {c["bottom"], c["upper"]} <= reach:
                broken.add(_key(s))
        # drop a broken stair together with its mirror so the stair list stays symmetric
        bad = broken | {_key(T.mirror_stair(_from_key(k), W)) for k in broken}
        stairs = [s for s in stairs if _key(s) not in bad]
        n = T.remove_unreachable(grid, stairs, sp1, symmetric=True)
        before = [row[:] for row in grid]
        for sp in spawns:
            T.clear_square(grid, sp["x"], sp["y"], 4, 0)
        cleared = sum(1 for y in range(H) for x in range(W) if before[y][x] != grid[y][x])
        if n or broken or cleared:
            log(f"  repair round {rnd}: dropped {len(broken)} stair(s), remove_unreachable changed "
                f"{n} cell(s), spawn squares changed {cleared}")
            continue
        break
    else:
        raise RuntimeError("repair loop did not settle in 30 rounds")
    stage(f"remove_unreachable + enforce ({rnd + 1} rounds)")
    return grid, stairs, spawns


def _key(s):
    return (s["x"], s["y"], s["side"], s["to"])


def _from_key(k):
    return {"x": k[0], "y": k[1], "side": k[2], "to": k[3]}


def _touch(a, b):
    """True if the stairs share or are 4-adjacent to a cell of each other."""
    ca = C.stair_cells(a).values()
    cb = set(C.stair_cells(b).values())
    for (x, y) in ca:
        if (x, y) in cb:
            return True
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if (x + dx, y + dy) in cb:
                return True
    return False


# ---------------------------------------------------------------- validator bridge
def validator_lines(data_dir, only=None):
    """Runs the real validate.py on data_dir and returns its check lines (filtered by number)."""
    proc = subprocess.run([sys.executable, "-B", VALIDATE, "--data", data_dir],
                          cwd=PROJECT_ROOT, capture_output=True, text=True)
    out = []
    for line in proc.stdout.splitlines():
        if not line.startswith("["):
            continue
        num = int(line.split("] ", 1)[1][:2])
        if only is None or num in only:
            out.append(line)
    return out


def validator_status(data_dir):
    """{check number: 'PASS'|'WARN'|'FAIL'|'INFO'} from the validator."""
    proc = subprocess.run([sys.executable, "-B", VALIDATE, "--data", data_dir],
                          cwd=PROJECT_ROOT, capture_output=True, text=True)
    res = {}
    for line in proc.stdout.splitlines():
        if line.startswith("["):
            status = line[1:line.index("]")]
            num = int(line.split("] ", 1)[1][:2])
            res[num] = status
    return res, proc.stdout


def compare_with_validator(msgs, data_dir, log):
    """Checks that check_terrain's verdict per check number matches the validator's."""
    mine = {}
    for m in msgs:
        num = int(m.split()[1][:2])
        status = "WARN" if "(warn)" in m else "FAIL"
        if mine.get(num) != "FAIL":
            mine[num] = status
    theirs, _ = validator_status(data_dir)
    mismatched = []
    for num in range(1, 16):
        a = mine.get(num, "PASS")
        b = theirs.get(num, "PASS")
        if b == "INFO":
            b = "PASS"
        if a != b:
            mismatched.append(f"{num:02d}: check_terrain {a} vs validate {b}")
    if mismatched:
        log("  check_terrain DISAGREES with validate.py: " + "; ".join(mismatched))
    else:
        log("  check_terrain agrees with validate.py on checks 01-15 (same FAIL/WARN per check)")
    return not mismatched


# ---------------------------------------------------------------- driver
def run_map(W, H, seed, out_dir, name, log):
    log(f"== {W}x{H} demo map ({name}) ==")
    t0 = time.time()
    grid, stairs, spawns = build_map(W, H, seed, log)
    gen = time.time() - t0
    log(f"  total generation: {gen:.2f} s")
    t = time.time()
    msgs = T.check_terrain(grid, stairs, spawns)
    log(f"  check_terrain: {time.time() - t:.2f} s")
    if msgs:
        log("  check_terrain messages:")
        for m in msgs:
            log("    " + m[:160])
    else:
        log("  check_terrain: no messages")
    log("  ASCII preview (~ water, 0/1/2 height, < > stairs, A/B spawns):")
    for line in T.ascii_preview(grid, stairs, spawns, max_cols=125).splitlines():
        log("    " + line)
    d = os.path.join(out_dir, name)
    T.save(d, grid, stairs, spawns)
    log(f"  wrote {d}")
    log(f"  validate.py --data {d}:")
    for line in validator_lines(d, only=set(range(1, 16))):
        log("    " + line)
    compare_with_validator(msgs, d, log)
    log("")
    return gen


def api_tests(grids, log):
    """Asserts on individual API functions. `grids` is a list of (name, grid, stairs, spawns)."""
    log("== API tests ==")
    n1 = T.value_noise(60, 40, 9, seed=3, octaves=2)
    n2 = T.value_noise(60, 40, 9, seed=3, octaves=2)
    assert n1 == n2, "value_noise not deterministic"
    assert all(0.0 <= v <= 1.0 for row in n1 for v in row), "value_noise out of 0..1"
    m = T.blob_mask(60, 40, 30, 20, 8, 6, seed=2)
    assert len(m) == 40 and len(m[0]) == 60 and m[20][30] is True and m[0][0] is False
    g = T.new_grid(10, 8, fill=0)
    T.paint(g, [[(x + y) % 2 == 0 for x in range(10)] for y in range(8)], 2, only_where={0})
    assert g[0][0] == 2 and g[0][1] == 0
    T.raise_where(g, [[True] * 10 for _ in range(8)], 1)
    assert min(min(r) for r in g) == 1
    t = T.new_grid(6, 2)
    t[0] = [1, 2, 3, 4, 5, 6]
    T.mirror_lr(t)
    assert t[0] == [1, 2, 3, 3, 2, 1]
    T.clear_square(t, 0, 0, 2, 0)          # clipped at the corner, must not raise
    assert t[0][2] == 0 and t[1][0] == 0
    st = {"x": 10, "y": 5, "side": "left", "to": 1}
    assert T.mirror_stair(T.mirror_stair(st, 60), 60) == st
    assert T.mirror_stair(st, 60) == {"x": 49, "y": 5, "side": "right", "to": 1}
    try:
        T.enforce_rules(violation_grid(), border=2, symmetric=False, max_iter=1)
        raise AssertionError("enforce_rules guard did not raise")
    except RuntimeError:
        pass
    log("  value_noise, blob_mask, paint, raise_where, mirror_lr, clear_square, mirror_stair, "
        "enforce guard: OK")

    # reachable() must match a naive BFS built on common.neighbors (on walkable cells).
    # common.neighbors recomputes the walkable grid on every call, so this runs on the small map only;
    # the 250x250 map is covered by validate.py check 13 instead.
    for name, grid, stairs, spawns in grids:
        if len(grid) * len(grid[0]) > 3000:
            continue
        p1 = (spawns[0]["x"], spawns[0]["y"])
        fast = T.reachable(grid, stairs, p1)
        walk = C.walkable_grid(grid, stairs)
        seen, dq = {p1}, [p1]
        while dq:
            cur = dq.pop()
            for n in C.neighbors(grid, stairs, cur[0], cur[1]):
                if n not in seen and walk[n[1]][n[0]]:
                    seen.add(n)
                    dq.append(n)
        assert fast == seen, f"{name}: reachable() differs from common.neighbors BFS"
        log(f"  reachable() == common.neighbors BFS on {name}: {len(fast)} cells")

    # unreachable plateau with no stairs and an isolated ground island are repaired
    g = T.new_grid(30, 20, fill=-1)
    for y in range(4, 16):
        for x in range(4, 26):
            g[y][x] = 0
    for y in range(6, 14):
        for x in range(10, 20):
            g[y][x] = 1                       # plateau, no stair: unreachable
    for y in range(17, 19):
        for x in range(2, 4):
            g[y][x] = 0                       # ground island surrounded by water
    T.mirror_lr(g)
    T.enforce_rules(g, border=2, symmetric=True)
    spawn = (5, 5)
    assert T.unreachable(g, [], spawn), "test setup: nothing unreachable"
    changed = T.remove_unreachable(g, [], spawn, symmetric=True)
    T.enforce_rules(g, border=2, symmetric=True)
    assert not T.unreachable(g, [], spawn), "remove_unreachable left cells unreachable"
    assert not T.check_grid(g, border=1), "repair left grid rule violations"
    assert changed > 0
    log(f"  remove_unreachable on a crafted map: {changed} cells changed, nothing unreachable: OK")

    # stair_candidates: every candidate passes common.stair_error and the placement rules
    for name, grid, stairs, spawns in grids:
        for level in (1, 2):
            for c in T.stair_candidates(grid, level, []):
                assert C.stair_error(grid, c) is None, f"{name}: candidate fails stair_error"
        log(f"  stair_candidates produce only valid stairs on {name}: OK")
    log("")


def cross_check(dirs, log):
    """check_terrain() vs validate.py on existing data directories (not built to pass)."""
    for d in dirs:
        if not os.path.exists(os.path.join(d, "heightmap.txt")):
            continue
        try:
            grid = C.load_heightmap(d)
        except ValueError as e:
            log(f"  {d}: heightmap unreadable ({e}), skipped")
            continue
        stairs = C.load_list(d, "stairs.json")
        spawns = C.load_list(d, "spawns.json")
        msgs = T.check_terrain(grid, stairs, spawns)
        log(f"  cross-check {d}:")
        compare_with_validator(msgs, d, log)


def main(argv=None):
    ap = argparse.ArgumentParser(description="terrain_tools demo and self-test")
    ap.add_argument("--out", default=DEFAULT_OUT, help="output root (default: scratchpad ttools dir)")
    args = ap.parse_args(argv)
    out = os.path.abspath(args.out)
    os.makedirs(out, exist_ok=True)

    def log(msg=""):
        print(msg, flush=True)

    selftest(out, log)
    gen_big = run_map(250, 250, 7, out, "demo", log)
    run_map(60, 40, 7, out, "demo60", log)
    grids = []
    for name in ("demo", "demo60"):
        d = os.path.join(out, name)
        grids.append((name, C.load_heightmap(d), C.load_list(d, "stairs.json"), C.load_list(d, "spawns.json")))
    api_tests(grids, log)
    log("== validator cross-check (includes directories that fail some checks) ==")
    cross_check([os.path.join(HERE, "sample"), os.path.join(HERE, "data"), os.path.join(out, "selftest")], log)
    log("")
    log(f"250x250 total generation time: {gen_big:.2f} s (limit 60 s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
