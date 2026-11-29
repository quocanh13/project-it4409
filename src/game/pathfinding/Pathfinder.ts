import { BinaryHeap } from "./BinaryHeap"
import { NavGrid, NEIGHBOR_BUFFER_SIZE, NONE, SQRT2 } from "./NavGrid"

export interface PathResult {
    /** Cells from start to goal, both included. Empty when there is no path. */
    cells: number[]
    /** Length of the path: 1 per straight or stair step, sqrt(2) per diagonal step. Infinity if no path. */
    cost: number
    /** Cells the search took off its open list: a measure of the work it did. */
    expanded: number
}

/** A* key = g + h * TIE_BREAK: among cells with the same f it expands the one closest to the goal first.
 * The factor is small enough that it cannot change which path is shortest. */
const TIE_BREAK = 1 + 1e-7

function noPath(expanded: number): PathResult {
    return { cells: [], cost: Infinity, expanded }
}

/**
 * Shortest-path searches over a NavGrid. One Pathfinder keeps its work buffers between searches,
 * so a search allocates nothing but its result. Not re-entrant: use one instance per caller.
 */
export class Pathfinder {
    readonly grid: NavGrid

    private readonly g: Float64Array
    private readonly parent: Int32Array
    /** seen[i] / closed[i] equal `stamp` when cell i was reached / closed by the current search,
     * so nothing has to be cleared between searches. */
    private readonly seen: Uint32Array
    private readonly closed: Uint32Array
    private stamp = 0
    private readonly heap = new BinaryHeap(4096)
    private readonly queue: Int32Array
    private readonly out = new Int32Array(NEIGHBOR_BUFFER_SIZE)
    private readonly cost = new Float64Array(NEIGHBOR_BUFFER_SIZE)
    /** Directions to search from a jump point: pairs (dx, dy). */
    private readonly directions = new Int8Array(16)

    constructor(grid: NavGrid) {
        this.grid = grid
        this.g = new Float64Array(grid.size)
        this.parent = new Int32Array(grid.size)
        this.seen = new Uint32Array(grid.size)
        this.closed = new Uint32Array(grid.size)
        this.queue = new Int32Array(grid.size)
    }

    /**
     * The search the game should use: rejects an unreachable goal in O(1) (otherwise A* would visit every
     * cell it can reach before giving up), then runs A* with 8 directions.
     */
    findPath(start: number, goal: number): PathResult {
        if (!this.grid.canReach(start, goal)) return noPath(0)
        return this.astar(start, goal, true)
    }

    /** Breadth-first search, 4 directions. Shortest in number of steps; visits cells in rings. */
    bfs(start: number, goal: number): PathResult {
        const grid = this.grid
        if (grid.walkable[start] !== 1 || grid.walkable[goal] !== 1) return noPath(0)
        const stamp = this.beginSearch()
        const queue = this.queue
        let head = 0
        let tail = 0
        queue[tail++] = start
        this.seen[start] = stamp
        this.parent[start] = NONE
        let expanded = 0
        while (head < tail) {
            const cell = queue[head++]
            expanded++
            if (cell === goal) return this.buildPath(goal, expanded)
            const n = grid.neighbors(cell, false, this.out, this.cost)
            for (let k = 0; k < n; k++) {
                const next = this.out[k]
                if (this.seen[next] === stamp) continue
                this.seen[next] = stamp
                this.parent[next] = cell
                queue[tail++] = next
            }
        }
        return noPath(expanded)
    }

    /**
     * A* with 4 or 8 directions (Manhattan or octile distance as the heuristic).
     * With useHeuristic = false it is Dijkstra's algorithm, used as the reference for shortest lengths.
     */
    astar(start: number, goal: number, diagonal: boolean, useHeuristic = true): PathResult {
        const grid = this.grid
        if (grid.walkable[start] !== 1 || grid.walkable[goal] !== 1) return noPath(0)
        const stamp = this.beginSearch()
        const w = grid.width
        const goalX = goal % w
        const goalY = (goal - goalX) / w
        const heap = this.heap
        heap.clear()
        this.g[start] = 0
        this.parent[start] = NONE
        this.seen[start] = stamp
        heap.push(start, 0)
        let expanded = 0
        while (heap.size > 0) {
            const cell = heap.pop()
            if (this.closed[cell] === stamp) continue
            this.closed[cell] = stamp
            expanded++
            if (cell === goal) return this.buildPath(goal, expanded)
            const n = grid.neighbors(cell, diagonal, this.out, this.cost)
            const g = this.g[cell]
            for (let k = 0; k < n; k++) {
                const next = this.out[k]
                if (this.closed[next] === stamp) continue
                const nextG = g + this.cost[k]
                if (this.seen[next] !== stamp || nextG < this.g[next]) {
                    this.seen[next] = stamp
                    this.g[next] = nextG
                    this.parent[next] = cell
                    const h = useHeuristic ? this.heuristic(next, goalX, goalY, diagonal) : 0
                    heap.push(next, nextG + h * TIE_BREAK)
                }
            }
        }
        return noPath(expanded)
    }

    /**
     * Jump Point Search (Harabor & Grastien 2011), 8 directions without corner cutting.
     * On a uniform-cost grid it finds the same lengths as A* but skips the cells in the middle of straight
     * and diagonal runs, so far fewer cells go through the heap. Adapted to this map: every stair entry cell
     * is treated as a jump point (scans stop there and the stair is added as an extra successor), and the
     * cells a unit reaches by a stair are expanded in all 8 directions.
     */
    jps(start: number, goal: number): PathResult {
        const grid = this.grid
        if (grid.walkable[start] !== 1 || grid.walkable[goal] !== 1) return noPath(0)
        const stamp = this.beginSearch()
        const w = grid.width
        const goalX = goal % w
        const goalY = (goal - goalX) / w
        const heap = this.heap
        heap.clear()
        this.g[start] = 0
        this.parent[start] = NONE
        this.seen[start] = stamp
        heap.push(start, 0)
        const pw = w + 2
        const goalPadded = grid.paddedIndex(goalX, goalY)
        const stops = grid.stairStopMask()
        let expanded = 0
        while (heap.size > 0) {
            const cell = heap.pop()
            if (this.closed[cell] === stamp) continue
            this.closed[cell] = stamp
            expanded++
            if (cell === goal) return this.buildPath(goal, expanded)
            const g = this.g[cell]

            if (grid.isStairTop(cell)) {
                const n = grid.neighbors(cell, false, this.out, this.cost)
                for (let k = 0; k < n; k++) this.relax(this.out[k], cell, g + 1, stamp, goalX, goalY)
                continue
            }

            const x = cell % w
            const y = (cell - x) / w
            const open = grid.openMask(grid.level[cell])
            const p = grid.paddedIndex(x, y)
            const directionCount = this.jumpDirections(cell, p, open, pw)
            for (let k = 0; k < directionCount; k++) {
                const dx = this.directions[2 * k]
                const dy = this.directions[2 * k + 1]
                const step = dx + dy * pw
                const jumpPoint = dx !== 0 && dy !== 0
                    ? this.jumpDiagonal(p + step, dx, dy * pw, open, stops, goalPadded)
                    : this.jumpStraight(p + step, step, dx !== 0 ? pw : 1, open, stops, goalPadded)
                if (jumpPoint === NONE) continue
                const jx = (jumpPoint % pw) - 1
                const jy = Math.floor(jumpPoint / pw) - 1
                this.relax(jy * w + jx, cell, g + octile(Math.abs(jx - x), Math.abs(jy - y)), stamp, goalX, goalY)
            }
            const links = grid.stairLinks(cell, this.out, this.cost, 0)
            for (let k = 0; k < links; k++) this.relax(this.out[k], cell, g + 1, stamp, goalX, goalY)
        }
        return noPath(expanded)
    }

    private relax(next: number, from: number, nextG: number, stamp: number, goalX: number, goalY: number): void {
        if (this.closed[next] === stamp) return
        if (this.seen[next] === stamp && nextG >= this.g[next]) return
        this.seen[next] = stamp
        this.g[next] = nextG
        this.parent[next] = from
        this.heap.push(next, nextG + this.heuristic(next, goalX, goalY, true) * TIE_BREAK)
    }

    /** Fills this.directions with the directions JPS must scan from `cell` (padded index p) and returns
     * how many. Pruning rules for 8 directions without corner cutting. */
    private jumpDirections(cell: number, p: number, open: Uint8Array, pw: number): number {
        const grid = this.grid
        const d = this.directions
        const parent = this.parent[cell]
        let n = 0

        if (parent === NONE || grid.isStairTop(parent)) {
            // Start cell, or a cell reached by a stair: the pruning rules do not apply, scan everywhere.
            const east = open[p + 1] === 1
            const west = open[p - 1] === 1
            const south = open[p + pw] === 1
            const north = open[p - pw] === 1
            if (east) { d[n++] = 1; d[n++] = 0 }
            if (west) { d[n++] = -1; d[n++] = 0 }
            if (south) { d[n++] = 0; d[n++] = 1 }
            if (north) { d[n++] = 0; d[n++] = -1 }
            if (south && east) { d[n++] = 1; d[n++] = 1 }
            if (south && west) { d[n++] = -1; d[n++] = 1 }
            if (north && east) { d[n++] = 1; d[n++] = -1 }
            if (north && west) { d[n++] = -1; d[n++] = -1 }
            return n / 2
        }

        const w = grid.width
        const px = parent % w
        const py = (parent - px) / w
        const x = cell % w
        const dx = Math.sign(x - px)
        const dy = Math.sign((cell - x) / w - py)
        if (dx !== 0 && dy !== 0) {
            const vertical = open[p + dy * pw] === 1
            const horizontal = open[p + dx] === 1
            if (vertical) { d[n++] = 0; d[n++] = dy }
            if (horizontal) { d[n++] = dx; d[n++] = 0 }
            if (vertical && horizontal) { d[n++] = dx; d[n++] = dy }
        } else if (dx !== 0) {
            const next = open[p + dx] === 1
            const down = open[p + pw] === 1
            const up = open[p - pw] === 1
            if (next) {
                d[n++] = dx; d[n++] = 0
                if (down) { d[n++] = dx; d[n++] = 1 }
                if (up) { d[n++] = dx; d[n++] = -1 }
            }
            if (down) { d[n++] = 0; d[n++] = 1 }
            if (up) { d[n++] = 0; d[n++] = -1 }
        } else {
            const next = open[p + dy * pw] === 1
            const right = open[p + 1] === 1
            const left = open[p - 1] === 1
            if (next) {
                d[n++] = 0; d[n++] = dy
                if (right) { d[n++] = 1; d[n++] = dy }
                if (left) { d[n++] = -1; d[n++] = dy }
            }
            if (right) { d[n++] = 1; d[n++] = 0 }
            if (left) { d[n++] = -1; d[n++] = 0 }
        }
        return n / 2
    }

    /**
     * Scans from padded index p, `step` at a time (one straight direction; `side` is the offset to the cells
     * beside the scan line). Returns the first jump point (padded index) or NONE at a dead end.
     * A cell beside the line is "forced" when the cell behind it is closed: without corner cutting, the only
     * short way to it goes through the scanned cell.
     */
    private jumpStraight(p: number, step: number, side: number, open: Uint8Array, stops: Uint8Array, goal: number): number {
        while (true) {
            if (open[p] !== 1) return NONE
            if (p === goal || stops[p] === 1) return p
            if ((open[p - side] === 1 && open[p - step - side] !== 1) ||
                (open[p + side] === 1 && open[p - step + side] !== 1)) return p
            p += step
        }
    }

    /** Scans diagonally from padded index p; a cell is a jump point when a straight scan from it finds one. */
    private jumpDiagonal(p: number, hStep: number, vStep: number, open: Uint8Array, stops: Uint8Array, goal: number): number {
        const pw = this.grid.width + 2
        while (true) {
            if (open[p] !== 1) return NONE
            if (p === goal || stops[p] === 1) return p
            if (this.jumpStraight(p + hStep, hStep, pw, open, stops, goal) !== NONE ||
                this.jumpStraight(p + vStep, vStep, 1, open, stops, goal) !== NONE) return p
            if (open[p + hStep] !== 1 || open[p + vStep] !== 1) return NONE
            p += hStep + vStep
        }
    }

    private heuristic(cell: number, goalX: number, goalY: number, diagonal: boolean): number {
        const w = this.grid.width
        const x = cell % w
        const y = (cell - x) / w
        const dx = Math.abs(x - goalX)
        const dy = Math.abs(y - goalY)
        return diagonal ? octile(dx, dy) : dx + dy
    }

    /** Follows the parent links back from the goal. Consecutive JPS jump points are joined by the
     * straight or diagonal run of cells between them, so every result is a list of adjacent cells. */
    private buildPath(goal: number, expanded: number): PathResult {
        const grid = this.grid
        const w = grid.width
        const nodes: number[] = []
        for (let cell = goal; cell !== NONE; cell = this.parent[cell]) nodes.push(cell)
        nodes.reverse()

        const cells = [nodes[0]]
        let cost = 0
        for (let k = 1; k < nodes.length; k++) {
            const from = nodes[k - 1]
            const to = nodes[k]
            if (grid.isStairTop(from) || grid.isStairTop(to)) {
                cells.push(to)
                cost += 1
                continue
            }
            const fx = from % w
            const fy = (from - fx) / w
            const tx = to % w
            const ty = (to - tx) / w
            const sx = Math.sign(tx - fx)
            const sy = Math.sign(ty - fy)
            const steps = Math.max(Math.abs(tx - fx), Math.abs(ty - fy))
            for (let t = 1; t <= steps; t++) cells.push((fy + sy * t) * w + fx + sx * t)
            cost += steps * (sx !== 0 && sy !== 0 ? SQRT2 : 1)
        }
        return { cells, cost, expanded }
    }

    private beginSearch(): number {
        this.stamp++
        if (this.stamp === 0xffffffff) {
            this.seen.fill(0)
            this.closed.fill(0)
            this.stamp = 1
        }
        return this.stamp
    }
}

/** Length of the shortest 8-direction path across an empty grid. */
export function octile(dx: number, dy: number): number {
    return dx > dy ? dx + (SQRT2 - 1) * dy : dy + (SQRT2 - 1) * dx
}
