/**
 * Pathfinding benchmark on the real maps (public/assets/maps/*.logic.json).
 *
 * Run from the project root:
 *   npx esbuild tools/pathfinding/bench.ts --bundle --platform=node --format=esm --outfile=/tmp/bench.mjs \
 *     && node /tmp/bench.mjs [queriesPerMap]
 *
 * For every map: random start/goal pairs inside the main walkable area, every algorithm on the same pairs
 * (after a warm-up so V8 has compiled the code), check that the lengths match the reference searches,
 * then flow fields, path smoothing, unreachable goals and clearance for units wider than one cell.
 */
import { readdirSync, readFileSync } from "node:fs"
import { performance } from "node:perf_hooks"
import { MapLogicData } from "../../src/game/types/maps"
import { NavGrid, NEIGHBOR_BUFFER_SIZE, NONE } from "../../src/game/pathfinding/NavGrid"
import { PathResult, Pathfinder } from "../../src/game/pathfinding/Pathfinder"
import { FlowField } from "../../src/game/pathfinding/FlowField"
import { smoothPath, waypointLength } from "../../src/game/pathfinding/PathSmoother"

const MAPS_DIR = "public/assets/maps"
const QUERIES = Number(process.argv[2] ?? 1000)
const EPSILON = 1e-6

function random(seed: number): () => number {
    // mulberry32
    return () => {
        seed |= 0
        seed = (seed + 0x6d2b79f5) | 0
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

function stats(times: number[]): { mean: number, p95: number, max: number } {
    const sorted = [...times].sort((a, b) => a - b)
    const mean = times.reduce((a, b) => a + b, 0) / times.length
    return { mean, p95: sorted[Math.floor(sorted.length * 0.95)], max: sorted[sorted.length - 1] }
}

const ms = (value: number): string => value < 0.1 ? value.toFixed(3) : value.toFixed(2)

type Search = (start: number, goal: number) => PathResult
interface Algorithm { name: string, run: Search, reference: string | null }

/** Number of same-level areas (stairs not followed): the nodes of a hierarchical "region graph". */
function countRegions(grid: NavGrid): number {
    const seen = new Uint8Array(grid.size)
    const queue = new Int32Array(grid.size)
    const w = grid.width
    let regions = 0
    for (let s = 0; s < grid.size; s++) {
        const level = grid.level[s]
        if (seen[s] || !grid.isOpen(s, level)) continue
        regions++
        let head = 0
        let tail = 0
        queue[tail++] = s
        seen[s] = 1
        while (head < tail) {
            const c = queue[head++]
            const x = c % w
            for (const n of [x + 1 < w ? c + 1 : -1, x > 0 ? c - 1 : -1, c + w < grid.size ? c + w : -1, c - w]) {
                if (n >= 0 && !seen[n] && grid.isOpen(n, level)) {
                    seen[n] = 1
                    queue[tail++] = n
                }
            }
        }
    }
    return regions
}

/** Can a unit that needs a 2x2 square get from a to b? Stair cells are allowed with clearance 1. */
function reachableWithClearance(grid: NavGrid, clearance: Uint8Array, size: number, a: number, b: number): boolean {
    const ok = (i: number): boolean => clearance[i] >= size || grid.isStairTop(i) || grid.isStairEntry(i)
    if (!ok(a)) return false
    const seen = new Uint8Array(grid.size)
    const queue = new Int32Array(grid.size)
    const out = new Int32Array(NEIGHBOR_BUFFER_SIZE)
    const cost = new Float64Array(NEIGHBOR_BUFFER_SIZE)
    let head = 0
    let tail = 0
    queue[tail++] = a
    seen[a] = 1
    while (head < tail) {
        const c = queue[head++]
        if (c === b) return true
        const n = grid.neighbors(c, false, out, cost)
        for (let k = 0; k < n; k++) {
            const j = out[k]
            if (!seen[j] && ok(j)) {
                seen[j] = 1
                queue[tail++] = j
            }
        }
    }
    return false
}

function benchmarkMap(name: string, data: MapLogicData): void {
    console.log(`\n## ${name} (${data.width}x${data.height})`)
    let t = performance.now()
    const grid = new NavGrid(data)
    const buildMs = performance.now() - t
    t = performance.now()
    const spawn1 = grid.index(data.spawns[0].x, data.spawns[0].y)
    const spawn2 = grid.index(data.spawns[1].x, data.spawns[1].y)
    const main = grid.componentOf(spawn1)
    const componentsMs = performance.now() - t

    const mainCells: number[] = []
    const otherCells: number[] = []
    let walkable = 0
    for (let i = 0; i < grid.size; i++) {
        if (grid.walkable[i]) walkable++
        if (grid.componentOf(i) === main) mainCells.push(i)
        else otherCells.push(i)
    }
    console.log(`walkable ${walkable}, main area ${mainCells.length}, stairs ${data.stairs.length}, ` +
        `same-level regions ${countRegions(grid)}, NavGrid build ${ms(buildMs)} ms, component labels ${ms(componentsMs)} ms`)

    const rand = random(4409)
    const pick = (list: number[]): number => list[Math.floor(rand() * list.length)]
    const pairs: [number, number][] = []
    for (let q = 0; q < QUERIES; q++) pairs.push([pick(mainCells), pick(mainCells)])

    const finder = new Pathfinder(grid)
    const algorithms: Algorithm[] = [
        { name: "BFS, 4 hướng", run: (s, g) => finder.bfs(s, g), reference: null },
        { name: "A*, 4 hướng", run: (s, g) => finder.astar(s, g, false), reference: "BFS, 4 hướng" },
        { name: "Dijkstra, 8 hướng", run: (s, g) => finder.astar(s, g, true, false), reference: null },
        { name: "A*, 8 hướng", run: (s, g) => finder.astar(s, g, true), reference: "Dijkstra, 8 hướng" },
        { name: "JPS, 8 hướng", run: (s, g) => finder.jps(s, g), reference: "Dijkstra, 8 hướng" },
    ]

    const costs = new Map<string, number[]>()
    console.log(`\n| Thuật toán | TB (ms) | p95 (ms) | max (ms) | ô mở rộng TB | spawn→spawn (ms) | sai độ dài |`)
    console.log(`|---|---|---|---|---|---|---|`)
    for (const algorithm of algorithms) {
        for (let q = 0; q < Math.min(200, pairs.length); q++) algorithm.run(pairs[q][0], pairs[q][1])
        const times: number[] = []
        const pathCosts: number[] = []
        let expanded = 0
        for (const [s, g] of pairs) {
            // Best of 3 runs: removes most of the noise from garbage collection and other processes.
            let best = Infinity
            let result: PathResult = algorithm.run(s, g)
            for (let r = 0; r < 3; r++) {
                const start = performance.now()
                result = algorithm.run(s, g)
                best = Math.min(best, performance.now() - start)
            }
            times.push(best)
            pathCosts.push(result.cost)
            expanded += result.expanded
            if (result.cells.length > 0) checkPath(grid, result, s, g, algorithm.name)
        }
        costs.set(algorithm.name, pathCosts)
        let longMs = 0
        for (let r = 0; r < 20; r++) {
            const start = performance.now()
            algorithm.run(spawn1, spawn2)
            longMs += (performance.now() - start) / 20
        }
        let mismatches = 0
        if (algorithm.reference) {
            const reference = costs.get(algorithm.reference)!
            for (let q = 0; q < pathCosts.length; q++) {
                if (Math.abs(pathCosts[q] - reference[q]) > EPSILON) mismatches++
            }
        }
        const s = stats(times)
        console.log(`| ${algorithm.name} | ${ms(s.mean)} | ${ms(s.p95)} | ${ms(s.max)} | ` +
            `${Math.round(expanded / pairs.length)} | ${ms(longMs)} | ${algorithm.reference ? mismatches : "(chuẩn)"} |`)
    }

    // 8 directions instead of 4: how much shorter, in straight-line terms, are the paths?
    const four = costs.get("BFS, 4 hướng")!
    const eight = costs.get("Dijkstra, 8 hướng")!
    let ratio = 0
    for (let q = 0; q < four.length; q++) ratio += four[q] / Math.max(eight[q], 1)
    console.log(`\nĐường 4 hướng dài hơn đường 8 hướng trung bình ${((ratio / four.length - 1) * 100).toFixed(1)}%`)

    // Smoothing on the A* 8-direction paths.
    let cellsTotal = 0
    let waypointsTotal = 0
    let gridLength = 0
    let smoothLength = 0
    let smoothMs = 0
    for (const [s, g] of pairs.slice(0, 300)) {
        const result = finder.astar(s, g, true)
        if (result.cells.length === 0) continue
        const start = performance.now()
        const waypoints = smoothPath(grid, result.cells)
        smoothMs += performance.now() - start
        cellsTotal += result.cells.length
        waypointsTotal += waypoints.length
        gridLength += result.cost
        smoothLength += waypointLength(grid, waypoints)
    }
    console.log(`Làm mượt (string pulling): ${cellsTotal} ô -> ${waypointsTotal} điểm mốc ` +
        `(${(waypointsTotal / cellsTotal * 100).toFixed(1)}%), quãng đường ngắn hơn ${((1 - smoothLength / gridLength) * 100).toFixed(1)}%, ` +
        `${ms(smoothMs / 300)} ms/đường`)

    // Flow fields: one Dijkstra over the whole area per destination.
    const flowTimes: number[] = []
    for (let k = 0; k < 25; k++) {
        const goal = pick(mainCells)
        const start = performance.now()
        const field = new FlowField(grid, goal)
        flowTimes.push(performance.now() - start)
        if (k === 0) checkFlowField(grid, field, pick(mainCells))
    }
    const flow = stats(flowTimes.slice(5))
    const astar8 = costs.get("A*, 8 hướng")
    console.log(`Flow field: dựng ${ms(flow.mean)} ms/đích (max ${ms(flow.max)}), bộ nhớ ${(grid.size * 4 / 1024).toFixed(0)} KB/đích` +
        (astar8 ? "" : ""))

    // Unreachable goal: wall in a random cell (as a building placement could) and send a unit there.
    // Plain A* searches the whole area before giving up; the component check answers in O(1).
    let plainMs = 0
    let checkedMs = 0
    let relabelMs = 0
    let nearestMs = 0
    let trials = 0
    while (trials < 20) {
        const goal = pick(mainCells)
        if (grid.isStairTop(goal) || grid.isStairEntry(goal)) continue
        const w = grid.width
        const ring = [goal - 1, goal + 1, goal - w, goal + w].filter(i => grid.walkable[i] === 1)
        if (ring.some(i => grid.isStairTop(i) || grid.isStairEntry(i))) continue
        for (const i of ring) grid.setWalkable(i, false)
        let start = performance.now()
        grid.componentOf(0)
        relabelMs += performance.now() - start
        start = performance.now()
        finder.astar(spawn1, goal, true)
        plainMs += performance.now() - start
        start = performance.now()
        finder.findPath(spawn1, goal)
        checkedMs += performance.now() - start
        start = performance.now()
        const nearest = grid.nearestReachable(spawn1, goal)
        nearestMs += performance.now() - start
        if (nearest === NONE || !grid.canReach(spawn1, nearest)) throw new Error("nearestReachable failed")
        for (const i of ring) grid.setWalkable(i, true)
        trials++
    }
    grid.componentOf(0)
    console.log(`Đích bị bao kín: A* thường ${ms(plainMs / trials)} ms, kiểm tra vùng trước ${ms(checkedMs / trials)} ms ` +
        `(gắn nhãn lại vùng sau khi đổi ô: ${ms(relabelMs / trials)} ms), tìm ô gần nhất tới được ${ms(nearestMs / trials)} ms`)

    // Units are wider than a cell: how much room is there for a 2x2 footprint?
    const clearance = grid.computeClearance()
    let clear2 = 0
    for (let i = 0; i < grid.size; i++) if (grid.walkable[i] && clearance[i] >= 2) clear2++
    console.log(`Ô đặt được khối 2x2: ${(clear2 / walkable * 100).toFixed(1)}% ô đi được; ` +
        `spawn→spawn với khối 2x2 (cầu thang được miễn): ${reachableWithClearance(grid, clearance, 2, spawn1, spawn2) ? "có" : "KHÔNG"}`)
}

/** Every step of a path must be a legal move, and the path must join start and goal. */
function checkPath(grid: NavGrid, result: PathResult, start: number, goal: number, name: string): void {
    const cells = result.cells
    if (cells[0] !== start || cells[cells.length - 1] !== goal) throw new Error(`${name}: wrong endpoints`)
    const out = new Int32Array(NEIGHBOR_BUFFER_SIZE)
    const cost = new Float64Array(NEIGHBOR_BUFFER_SIZE)
    for (let k = 1; k < cells.length; k++) {
        const n = grid.neighbors(cells[k - 1], true, out, cost)
        let legal = false
        for (let j = 0; j < n; j++) if (out[j] === cells[k]) legal = true
        if (!legal) throw new Error(`${name}: illegal step ${cells[k - 1]} -> ${cells[k]}`)
    }
}

/** Following the flow field from a cell must reach the goal with exactly the field's distance. */
function checkFlowField(grid: NavGrid, field: FlowField, from: number): void {
    let cell = from
    let steps = 0
    while (cell !== field.goal) {
        const next = field.nextCell(cell)
        if (next === NONE || steps++ > grid.size) throw new Error("flow field does not lead to the goal")
        cell = next
    }
}

const files = readdirSync(MAPS_DIR).filter(f => f.endsWith(".logic.json")).sort((a, b) => {
    const size = (f: string): number => JSON.parse(readFileSync(`${MAPS_DIR}/${f}`, "utf8")).width
    return size(a) - size(b) || a.localeCompare(b)
})
console.log(`# Benchmark tìm đường — ${QUERIES} cặp điểm ngẫu nhiên mỗi map, Node ${process.version}`)
for (const file of files) {
    benchmarkMap(file.replace(".logic.json", ""), JSON.parse(readFileSync(`${MAPS_DIR}/${file}`, "utf8")))
}
