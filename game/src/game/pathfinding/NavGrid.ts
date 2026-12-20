import { MapGridData } from "../types/maps"

export const NONE = -1
export const SQRT2 = Math.SQRT2

/** Room the neighbour buffers need: 8 grid moves plus the stairs that start at one cell. */
export const NEIGHBOR_BUFFER_SIZE = 16

/**
 * The movement rules of a map packed into typed arrays, for fast path searches.
 * A cell is referred to by its index: index = y * width + x.
 *
 * Rules (the same as GameMap.getNeighbors and tools/mapgen/validate.py):
 * - a unit can only stand on walkable cells (not water, not a cliff, not a cell blocked by an object);
 * - it moves between neighbouring cells of the same height level;
 * - the top tile of a stair connects only to the stair's bottom tile and to the plateau cell beside it,
 *   so stairs are the only way to change level.
 * Diagonal moves, when a search allows them, stay on one level and never cut a corner:
 * both orthogonal cells next to the move must be open as well.
 */
export class NavGrid {
    readonly width: number
    readonly height: number
    readonly size: number
    /** 1 where a unit can stand. */
    readonly walkable: Uint8Array
    /** Height level of each cell: -1 water, 0 ground, 1 plateau, 2 high plateau. */
    readonly level: Int8Array
    /** For the top tile of a stair: its bottom tile and the plateau cell it leads to. NONE elsewhere. */
    readonly stairBottom: Int32Array
    readonly stairUpper: Int32Array
    /** For the bottom tile or the plateau cell of a stair: the stair's top tile. NONE elsewhere. */
    readonly stairEntry: Int32Array

    /** The rare cells that lead into more than one stair (for example the plateau cell of one stair
     * that is also the bottom tile of the next stair up). */
    private readonly extraEntries = new Map<number, number[]>()
    private components: Int32Array | null = null
    /** Per level: 1 where isOpen(i, level), surrounded by a border of 0s (see paddedIndex). */
    private readonly openMasks = new Map<number, Uint8Array>()
    private stopMask: Uint8Array | null = null

    constructor(data: MapGridData) {
        this.width = data.width
        this.height = data.height
        this.size = this.width * this.height
        this.walkable = new Uint8Array(this.size)
        this.level = new Int8Array(this.size)
        this.stairBottom = new Int32Array(this.size).fill(NONE)
        this.stairUpper = new Int32Array(this.size).fill(NONE)
        this.stairEntry = new Int32Array(this.size).fill(NONE)

        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                const i = y * this.width + x
                this.walkable[i] = data.walkable[y][x] === 1 ? 1 : 0
                this.level[i] = data.heights[y][x]
            }
        }
        for (const stair of data.stairs) {
            const top = this.index(stair.x, stair.y)
            const bottom = this.index(stair.x, stair.y + 1)
            const upper = this.index(stair.side === "left" ? stair.x + 1 : stair.x - 1, stair.y)
            this.stairBottom[top] = bottom
            this.stairUpper[top] = upper
            this.addEntry(bottom, top)
            this.addEntry(upper, top)
        }
    }

    index(x: number, y: number): number {
        return y * this.width + x
    }

    /** True if a unit walking on `level` can step on cell i. Stair top tiles are excluded:
     * they are only entered through their own two links. */
    isOpen(i: number, level: number): boolean {
        return this.walkable[i] === 1 && this.level[i] === level && this.stairBottom[i] === NONE
    }

    /** isOpen for coordinates that may lie outside the map. */
    isOpenAt(x: number, y: number, level: number): boolean {
        return x >= 0 && y >= 0 && x < this.width && y < this.height && this.isOpen(y * this.width + x, level)
    }

    /** Index of cell (x, y) in the padded masks: one extra row/column of closed cells on every side,
     * so a scan can step off the map without bounds checks. */
    paddedIndex(x: number, y: number): number {
        return (y + 1) * (this.width + 2) + x + 1
    }

    /** Padded mask of the cells open on `level` (built on first use, kept up to date by setWalkable). */
    openMask(level: number): Uint8Array {
        let mask = this.openMasks.get(level)
        if (!mask) {
            mask = new Uint8Array((this.width + 2) * (this.height + 2))
            for (let y = 0; y < this.height; y++) {
                for (let x = 0; x < this.width; x++) {
                    if (this.isOpen(y * this.width + x, level)) mask[this.paddedIndex(x, y)] = 1
                }
            }
            this.openMasks.set(level, mask)
        }
        return mask
    }

    /** Padded mask of the stair entry cells, where a Jump Point Search scan must stop. */
    stairStopMask(): Uint8Array {
        if (!this.stopMask) {
            this.stopMask = new Uint8Array((this.width + 2) * (this.height + 2))
            for (let i = 0; i < this.size; i++) {
                if (this.stairEntry[i] !== NONE) this.stopMask[this.paddedIndex(i % this.width, Math.floor(i / this.width))] = 1
            }
        }
        return this.stopMask
    }

    isStairTop(i: number): boolean {
        return this.stairBottom[i] !== NONE
    }

    /** True for the bottom tile or the plateau cell of a stair. */
    isStairEntry(i: number): boolean {
        return this.stairEntry[i] !== NONE
    }

    /**
     * Writes the cells reachable in one step from cell i into `out` and the step costs into `cost`
     * (1 for a straight step or a stair step, sqrt(2) for a diagonal step) and returns how many there are.
     * Both buffers need NEIGHBOR_BUFFER_SIZE entries.
     */
    neighbors(i: number, diagonal: boolean, out: Int32Array, cost: Float64Array): number {
        if (this.walkable[i] !== 1) return 0
        let n = 0
        const bottom = this.stairBottom[i]
        if (bottom !== NONE) {
            if (this.walkable[bottom] === 1) { out[n] = bottom; cost[n++] = 1 }
            const upper = this.stairUpper[i]
            if (this.walkable[upper] === 1) { out[n] = upper; cost[n++] = 1 }
            return n
        }

        const w = this.width
        const level = this.level[i]
        const x = i % w
        const east = x + 1 < w && this.isOpen(i + 1, level)
        const west = x > 0 && this.isOpen(i - 1, level)
        const south = i + w < this.size && this.isOpen(i + w, level)
        const north = i >= w && this.isOpen(i - w, level)
        if (east) { out[n] = i + 1; cost[n++] = 1 }
        if (west) { out[n] = i - 1; cost[n++] = 1 }
        if (south) { out[n] = i + w; cost[n++] = 1 }
        if (north) { out[n] = i - w; cost[n++] = 1 }
        if (diagonal) {
            if (south && east && this.isOpen(i + w + 1, level)) { out[n] = i + w + 1; cost[n++] = SQRT2 }
            if (south && west && this.isOpen(i + w - 1, level)) { out[n] = i + w - 1; cost[n++] = SQRT2 }
            if (north && east && this.isOpen(i - w + 1, level)) { out[n] = i - w + 1; cost[n++] = SQRT2 }
            if (north && west && this.isOpen(i - w - 1, level)) { out[n] = i - w - 1; cost[n++] = SQRT2 }
        }
        return this.stairLinks(i, out, cost, n)
    }

    /** Appends the stair top tiles that cell i leads into (cost 1 each) after the first n entries. */
    stairLinks(i: number, out: Int32Array, cost: Float64Array, n: number): number {
        const top = this.stairEntry[i]
        if (top === NONE) return n
        if (this.walkable[top] === 1) { out[n] = top; cost[n++] = 1 }
        const extra = this.extraEntries.get(i)
        if (extra) {
            for (const other of extra) {
                if (this.walkable[other] === 1) { out[n] = other; cost[n++] = 1 }
            }
        }
        return n
    }

    /**
     * Id of the connected area of cell i: two cells have the same id exactly when a path exists between
     * them. NONE for cells nobody can stand on. The labels are computed once (one flood fill over the map)
     * and recomputed after setWalkable changes something.
     */
    componentOf(i: number): number {
        if (!this.components) this.components = this.labelComponents()
        return this.components[i]
    }

    /** O(1) answer to "is there any path from a to b?". */
    canReach(a: number, b: number): boolean {
        const component = this.componentOf(a)
        return component !== NONE && component === this.componentOf(b)
    }

    /** Blocks or frees a cell, for example when a building is placed or a tree is cut down. */
    setWalkable(i: number, walkable: boolean): void {
        const value = walkable ? 1 : 0
        if (this.walkable[i] === value) return
        this.walkable[i] = value
        this.components = null
        const padded = this.paddedIndex(i % this.width, Math.floor(i / this.width))
        for (const [level, mask] of this.openMasks) mask[padded] = this.isOpen(i, level) ? 1 : 0
    }

    /**
     * The cell closest to `target` (straight-line distance) that a unit standing on `from` can reach.
     * Used when the player orders a move onto water, a cliff or an area the unit cannot get to.
     * NONE if the unit cannot move at all.
     */
    nearestReachable(from: number, target: number): number {
        const component = this.componentOf(from)
        if (component === NONE) return NONE
        if (this.components![target] === component) return target
        return this.nearestCell(target, i => this.components![i] === component)
    }

    /** The walkable cell closest to cell i (i itself when it is walkable), for a unit that stands
     * somewhere it should not, such as on a cliff tile. NONE if the map has no walkable cell. */
    nearestWalkable(i: number): number {
        if (this.walkable[i] === 1) return i
        return this.nearestCell(i, cell => this.walkable[cell] === 1)
    }

    /** Closest ordinary open cell, excluding blocked tiles and stair tops. */
    nearestOpen(i: number): number {
        if (this.isOpen(i, this.level[i])) return i
        return this.nearestCell(i, cell => this.isOpen(cell, this.level[cell]))
    }

    /** Closest ordinary open cell of one height level, at most `radius` cells away; NONE if there is none. */
    nearestOpenOn(i: number, level: number, radius: number): number {
        if (this.isOpen(i, level)) return i
        return this.nearestCell(i, cell => this.isOpen(cell, level), radius)
    }

    /** Closest cell to `target` (straight-line distance) that satisfies `accept`; NONE if there is none. */
    private nearestCell(target: number, accept: (i: number) => boolean,
        maxRadius = Math.max(this.width, this.height)): number {
        const w = this.width
        const tx = target % w
        const ty = (target - tx) / w
        let best = NONE
        let bestDistance = Infinity
        for (let r = 1; r <= maxRadius && r < bestDistance; r++) {
            // Cells at Chebyshev distance r, ring by ring; none of them is closer than r in a straight line.
            for (let dy = -r; dy <= r; dy++) {
                const y = ty + dy
                if (y < 0 || y >= this.height) continue
                const step = dy === -r || dy === r ? 1 : 2 * r
                for (let dx = -r; dx <= r; dx += step) {
                    const x = tx + dx
                    if (x < 0 || x >= w) continue
                    const i = y * w + x
                    if (!accept(i)) continue
                    const distance = Math.hypot(dx, dy)
                    if (distance < bestDistance) {
                        bestDistance = distance
                        best = i
                    }
                }
            }
        }
        return best
    }

    /**
     * clearance[i] = side of the largest square of open cells of the same level whose top-left cell is i
     * (0 where nobody can stand). A unit that needs a k x k square may only stand where clearance >= k
     * (the annotation used by HAA*, Harabor & Botea 2008).
     */
    computeClearance(): Uint8Array {
        const w = this.width
        const clearance = new Uint8Array(this.size)
        for (let y = this.height - 1; y >= 0; y--) {
            for (let x = w - 1; x >= 0; x--) {
                const i = y * w + x
                const level = this.level[i]
                if (!this.isOpen(i, level)) continue
                const right = x + 1 < w && this.level[i + 1] === level ? clearance[i + 1] : 0
                const down = y + 1 < this.height && this.level[i + w] === level ? clearance[i + w] : 0
                const diagonal = x + 1 < w && y + 1 < this.height && this.level[i + w + 1] === level
                    ? clearance[i + w + 1] : 0
                clearance[i] = Math.min(255, 1 + Math.min(right, down, diagonal))
            }
        }
        return clearance
    }

    private addEntry(cell: number, top: number): void {
        if (this.stairEntry[cell] === NONE) {
            this.stairEntry[cell] = top
            return
        }
        const list = this.extraEntries.get(cell) ?? []
        list.push(top)
        this.extraEntries.set(cell, list)
    }

    private labelComponents(): Int32Array {
        const labels = new Int32Array(this.size).fill(NONE)
        const queue = new Int32Array(this.size)
        const out = new Int32Array(NEIGHBOR_BUFFER_SIZE)
        const cost = new Float64Array(NEIGHBOR_BUFFER_SIZE)
        let next = 0
        for (let start = 0; start < this.size; start++) {
            if (this.walkable[start] !== 1 || labels[start] !== NONE) continue
            let head = 0
            let tail = 0
            queue[tail++] = start
            labels[start] = next
            while (head < tail) {
                const cell = queue[head++]
                // 4 directions are enough: a diagonal step never connects cells that are not
                // already connected through its two orthogonal cells.
                const n = this.neighbors(cell, false, out, cost)
                for (let k = 0; k < n; k++) {
                    const j = out[k]
                    if (labels[j] === NONE) {
                        labels[j] = next
                        queue[tail++] = j
                    }
                }
            }
            next++
        }
        return labels
    }
}
