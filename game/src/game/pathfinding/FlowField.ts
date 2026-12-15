import { BinaryHeap } from "./BinaryHeap"
import { NavGrid, NEIGHBOR_BUFFER_SIZE, NONE } from "./NavGrid"

/**
 * Distance from every reachable cell to one goal (Dijkstra from the goal, 8 directions).
 * It is built once per destination and shared by every unit sent there: a unit only has to step to the
 * neighbouring cell with the smallest distance, so the cost no longer grows with the number of units
 * (Emerson, "Crowd Pathfinding and Steering Using Flow Field Tiles", Game AI Pro 2013).
 */
export class FlowField {
    readonly goal: number
    /** Path length to the goal; Infinity where the goal cannot be reached. */
    readonly distance: Float32Array

    private readonly grid: NavGrid
    private readonly out = new Int32Array(NEIGHBOR_BUFFER_SIZE)
    private readonly cost = new Float64Array(NEIGHBOR_BUFFER_SIZE)

    constructor(grid: NavGrid, goal: number) {
        this.grid = grid
        this.goal = goal
        this.distance = new Float32Array(grid.size).fill(Infinity)
        if (grid.walkable[goal] === 1) this.build()
    }

    /** The cell to step to from cell i, or NONE at the goal and where the goal cannot be reached. */
    nextCell(i: number): number {
        if (i === this.goal || this.distance[i] === Infinity) return NONE
        const n = this.grid.neighbors(i, true, this.out, this.cost)
        let best = NONE
        let bestDistance = this.distance[i]
        for (let k = 0; k < n; k++) {
            const d = this.distance[this.out[k]] + this.cost[k]
            if (d < bestDistance + 1e-4 && (best === NONE || d < bestDistance)) {
                best = this.out[k]
                bestDistance = d
            }
        }
        return best
    }

    private build(): void {
        // Every move is reversible with the same cost, so distances from the goal are distances to it.
        const heap = new BinaryHeap(4096)
        const done = new Uint8Array(this.grid.size)
        this.distance[this.goal] = 0
        heap.push(this.goal, 0)
        while (heap.size > 0) {
            const cell = heap.pop()
            if (done[cell] === 1) continue
            done[cell] = 1
            const d = this.distance[cell]
            const n = this.grid.neighbors(cell, true, this.out, this.cost)
            for (let k = 0; k < n; k++) {
                const next = this.out[k]
                const nd = d + this.cost[k]
                if (nd < this.distance[next]) {
                    this.distance[next] = nd
                    heap.push(next, nd)
                }
            }
        }
    }
}
