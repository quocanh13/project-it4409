import { MapGridData } from "../types/maps"
import { NavGrid, NONE } from "./NavGrid"
import { Pathfinder } from "./Pathfinder"
import { smoothPath } from "./PathSmoother"

/** Where a unit moves: on land, or (fish) on water. */
export type MovementLayer = "land" | "water"

export interface WorldPoint {
    x: number,
    y: number
}

export interface WorldRect {
    left: number,
    top: number,
    right: number,
    bottom: number
}

/** Size (px) of a cell of the grid of a world without a map. */
export const NAV_CELL_SIZE = 32

interface Layer {
    grid: NavGrid,
    pathfinder: Pathfinder
}

/**
 * Where units can walk and swim: the terrain of the map (water, cliffs, stairs, objects of the map) with
 * obstacles (buildings) on it, and the paths through it.
 */
export class NavMap {
    readonly width: number
    readonly height: number
    private readonly layers: Record<MovementLayer, Layer>
    /** 1 where the terrain itself lets a unit on land stand. */
    private readonly terrain: Uint8Array
    /** Cells of every obstacle on the map. */
    private readonly obstacles = new Set<number[]>()
    /** Number of obstacles on each cell. */
    private readonly blockers: Uint16Array

    constructor(data: MapGridData, readonly cellSize: number) {
        this.width = data.width
        this.height = data.height
        const layer = (grid: NavGrid) => ({ grid, pathfinder: new Pathfinder(grid) })
        const land = layer(new NavGrid(data))
        // Swimmers: every water cell is open, on one level. A world without water has only one layer.
        const water = data.heights.some(row => row.some(height => height < 0)) ? layer(new NavGrid({
            ...data,
            walkable: data.heights.map(row => row.map(height => height < 0 ? 1 : 0)),
            stairs: []
        })) : land
        this.layers = { land, water }
        this.terrain = land.grid.walkable.slice()
        this.blockers = new Uint16Array(this.width * this.height)
    }

    /** A flat world without terrain: only obstacles are in the way. */
    static flat(widthInPixels: number, heightInPixels: number, cellSize = NAV_CELL_SIZE): NavMap {
        const width = Math.ceil(widthInPixels / cellSize)
        const height = Math.ceil(heightInPixels / cellSize)
        const rows = (value: number) => Array.from({ length: height }, () => new Array<number>(width).fill(value))
        return new NavMap({ width, height, heights: rows(0), walkable: rows(1), stairs: [] }, cellSize)
    }

    get widthInPixels(): number {
        return this.width * this.cellSize
    }

    get heightInPixels(): number {
        return this.height * this.cellSize
    }

    /** World position of the centre of a cell. */
    cellToWorld(x: number, y: number): WorldPoint {
        return { x: (x + 0.5) * this.cellSize, y: (y + 0.5) * this.cellSize }
    }

    /** True if a unit of `layer` can stand on this point. */
    isOpenAt(x: number, y: number, layer: MovementLayer = "land"): boolean {
        return this.layers[layer].grid.walkable[this.cellAt(x, y)] === 1
    }

    /**
     * Makes paths on land go around a rectangle: blocks every cell it covers by at least a third of a cell
     * in both directions (at least the cell under its centre). Returns a handle for removeObstacle().
     */
    addObstacle(area: WorldRect): number[] {
        const overlap = this.cellSize / 3
        const x0 = this.column(area.left + overlap), x1 = this.column(area.right - overlap)
        const y0 = this.row(area.top + overlap), y1 = this.row(area.bottom - overlap)
        const cells: number[] = []
        for (let y = y0; y <= y1; y++)
            for (let x = x0; x <= x1; x++)
                cells.push(y * this.width + x)
        if (cells.length === 0)
            cells.push(this.cellAt((area.left + area.right) / 2, (area.top + area.bottom) / 2))
        this.obstacles.add(cells)
        this.count(cells, 1)
        return cells
    }

    removeObstacle(cells: number[]): void {
        if (!this.obstacles.delete(cells)) return
        this.count(cells, -1)
    }

    /**
     * Waypoints of the shortest way from one point to another (Jump Point Search, then the unneeded
     * waypoints are removed). The last one is the destination itself, or, when that cannot be reached
     * (water, a cliff, another island), the centre of the closest cell that can. Empty when the unit cannot
     * move at all. An obstacle that the start or the destination lies in does not block this path: a unit
     * can walk out of the building it comes from, and into the building it was sent to.
     */
    findPath(fromX: number, fromY: number, toX: number, toY: number, layer: MovementLayer = "land"): WorldPoint[] {
        const { grid, pathfinder } = this.layers[layer]
        const from = this.cellAt(fromX, fromY)
        const to = this.cellAt(toX, toY)
        const entered = grid === this.layers.land.grid
            ? [...this.obstacles].filter(cells => cells.includes(from) || cells.includes(to))
            : []
        for (const cells of entered) this.count(cells, -1)
        try {
            const start = grid.nearestWalkable(from)
            if (start === NONE) return []
            const goal = grid.nearestReachable(start, to)
            if (goal === NONE) return []
            const path = pathfinder.jps(start, goal)
            if (path.cells.length === 0) return []
            const waypoints = smoothPath(grid, path.cells)
                .map(cell => this.cellToWorld(cell % this.width, Math.floor(cell / this.width)))
            // The unit already stands in the start cell: it can head straight for the next waypoint.
            if (start === from && waypoints.length > 1) waypoints.shift()
            if (goal === to) waypoints[waypoints.length - 1] = { x: toX, y: toY }
            return waypoints
        } finally {
            for (const cells of entered) this.count(cells, 1)
        }
    }

    /** True if a unit of `layer` standing at `from` can get to the cell of `to`. */
    canReach(from: WorldPoint, to: WorldPoint, layer: MovementLayer = "land"): boolean {
        const grid = this.layers[layer].grid
        const start = grid.nearestWalkable(this.cellAt(from.x, from.y))
        if (start === NONE) return false
        const goal = this.cellAt(to.x, to.y)
        return grid.nearestReachable(start, goal) === goal
    }

    /**
     * The free spot closest to (x, y) for something `size` x `size` cells big: every cell of the square is
     * open on one level of `layer`, none leads into a stair and none is in `taken`. Returns the centre of the
     * square and its cells (add them to `taken`), or null if there is none nearby.
     */
    findFreeSpot(
        x: number,
        y: number,
        size: number,
        taken: ReadonlySet<number> = new Set(),
        layer: MovementLayer = "land"
    ): { x: number, y: number, cells: number[] } | null {
        const grid = this.layers[layer].grid
        const centreX = this.column(x), centreY = this.row(y)
        for (let r = 0; r <= 40; r++) {
            for (let dy = -r; dy <= r; dy++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
                    const x0 = centreX + dx - Math.floor(size / 2)
                    const y0 = centreY + dy - Math.floor(size / 2)
                    if (x0 < 0 || y0 < 0 || x0 + size > this.width || y0 + size > this.height) continue
                    const level = grid.level[y0 * this.width + x0]
                    const cells: number[] = []
                    for (let cy = y0; cy < y0 + size; cy++)
                        for (let cx = x0; cx < x0 + size; cx++)
                            cells.push(cy * this.width + cx)
                    if (cells.every(i => grid.isOpen(i, level) && !grid.isStairEntry(i) && !taken.has(i)))
                        return { x: (x0 + size / 2) * this.cellSize, y: (y0 + size / 2) * this.cellSize, cells }
                }
            }
        }
        return null
    }

    private count(cells: number[], change: 1 | -1): void {
        for (const cell of cells) {
            this.blockers[cell] += change
            this.layers.land.grid.setWalkable(cell, this.blockers[cell] === 0 && this.terrain[cell] === 1)
        }
    }

    private column(x: number): number {
        return Math.min(this.width - 1, Math.max(0, Math.floor(x / this.cellSize)))
    }

    private row(y: number): number {
        return Math.min(this.height - 1, Math.max(0, Math.floor(y / this.cellSize)))
    }

    private cellAt(x: number, y: number): number {
        return this.row(y) * this.width + this.column(x)
    }
}
