import { MapCell, MapLogicData, MapResource, MapSpawn, MapStair } from "../types/maps";
import { NavGrid, NONE } from "../pathfinding/NavGrid";
import { Pathfinder } from "../pathfinding/Pathfinder";
import { smoothPath } from "../pathfinding/PathSmoother";

/** Where a unit can move: on walkable land (most units) or on water (fishes, boats). */
export type MovementLayer = "land" | "water"

export interface WorldPoint {
    x: number,
    y: number
}

/** Search used by findPath(): JPS by default; A* and Dijkstra are there to compare them in the debug panel. */
export type PathAlgorithm = "jps" | "astar" | "dijkstra"
export const PATH_ALGORITHMS: PathAlgorithm[] = ["jps", "astar", "dijkstra"]

/** Measures of one findPath() call. */
export interface PathSearchStats {
    algorithm: PathAlgorithm,
    /** Time of the whole call (search + smoothing), ms. */
    ms: number,
    /** Cells taken off the open list by the search. */
    expanded: number,
    /** Length of the grid path in cells, and number of waypoints after smoothing. */
    cells: number,
    waypoints: number,
    /** False when the clicked cell could not be reached and the path ends at the closest reachable cell. */
    reachedTarget: boolean
}

/** A rectangle in world pixels. */
export interface WorldRect {
    left: number,
    top: number,
    right: number,
    bottom: number
}

interface StairCells {
    top: MapCell,
    bottom: MapCell,
    upper: MapCell
}

const DIRECTIONS: MapCell[] = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 }
]

/**
 * Grid data of a loaded map: heights, walkable cells and stairs.
 * Cells are (x, y) tile coordinates; world coordinates are pixels in the scene.
 */
export class GameMap {
    /** Size of the map in cells. */
    readonly width: number
    readonly height: number
    /** Size of one cell in world pixels (tile size multiplied by the game scale). */
    readonly cellSize: number
    /** Size of the map in world pixels. */
    readonly widthInPixels: number
    readonly heightInPixels: number

    /** heights[y][x]: -1 water, 0 ground, 1 plateau, 2 high plateau. */
    readonly heights: number[][]
    readonly stairs: MapStair[]
    readonly spawns: MapSpawn[]
    readonly resources: MapResource[]

    private walkable: boolean[][]
    /** Walkable cells of the map file, before any building or resource is placed. */
    private readonly terrainWalkable: boolean[][]
    /** How many entities (buildings, trees, gold...) stand on each cell. A cell is free again only at 0. */
    private readonly blockers: Uint16Array
    /** Packed copies of the movement rules for the path searches (src/game/pathfinding). */
    private readonly grids: Record<MovementLayer, NavGrid>
    private readonly pathfinders: Record<MovementLayer, Pathfinder>
    private stairTops = new Map<string, StairCells>()
    /** Search used by findPath(). */
    pathAlgorithm: PathAlgorithm = "jps"
    /** Measures of the last findPath() call (null if it found nothing). */
    lastSearch: PathSearchStats | null = null

    constructor(data: MapLogicData, scale: number) {
        this.width = data.width
        this.height = data.height
        this.cellSize = data.tile * scale
        this.widthInPixels = this.width * this.cellSize
        this.heightInPixels = this.height * this.cellSize
        this.heights = data.heights
        this.walkable = data.walkable.map(row => row.map(value => value === 1))
        this.terrainWalkable = this.walkable.map(row => [...row])
        this.blockers = new Uint16Array(this.width * this.height)
        this.stairs = data.stairs
        this.resources = data.resources
        this.spawns = data.spawns.map(spawn => ({
            ...spawn,
            worldX: (spawn.x + 0.5) * this.cellSize,
            worldY: (spawn.y + 0.5) * this.cellSize
        }))
        for (const stair of this.stairs) {
            const cells = GameMap.getStairCells(stair)
            this.stairTops.set(GameMap.cellKey(cells.top.x, cells.top.y), cells)
        }
        this.grids = {
            land: new NavGrid(data),
            water: new NavGrid(GameMap.waterData(data))
        }
        this.pathfinders = {
            land: new Pathfinder(this.grids.land),
            water: new Pathfinder(this.grids.water)
        }
    }

    /** The map as seen by a swimmer: every water cell is open, on one level, and there are no stairs. */
    private static waterData(data: MapLogicData): MapLogicData {
        return {
            ...data,
            walkable: data.heights.map(row => row.map(height => height < 0 ? 1 : 0)),
            stairs: []
        }
    }

    /**
     * Waypoints (world positions) of the shortest way from one point to another: Jump Point Search on the
     * grid, then the waypoints a unit does not need are removed (string pulling), so it walks in straight
     * lines and only turns at corners and stairs. When the destination cannot be reached (water, a cliff,
     * another island...) the path ends at the closest reachable cell. Empty when the unit cannot move.
     */
    findPath(fromX: number, fromY: number, toX: number, toY: number, layer: MovementLayer = "land"): WorldPoint[] {
        const began = performance.now()
        this.lastSearch = null
        const grid = this.grids[layer]
        const from = this.clampedCell(fromX, fromY)
        const to = this.clampedCell(toX, toY)
        const fromCell = grid.index(from.x, from.y)
        // A unit placed on a blocked cell first walks to the closest open one.
        const start = grid.nearestWalkable(fromCell)
        if (start === NONE) return []
        const target = grid.index(to.x, to.y)
        const goal = grid.nearestReachable(start, target)
        if (goal === NONE) return []

        const pathfinder = this.pathfinders[layer]
        const path = this.pathAlgorithm === "jps" ? pathfinder.jps(start, goal)
            : pathfinder.astar(start, goal, true, this.pathAlgorithm === "astar")
        if (path.cells.length === 0) return []
        const waypoints = smoothPath(grid, path.cells).map(cell => this.cellToWorld(cell % this.width, Math.floor(cell / this.width)))
        // The unit already stands in the start cell: it can head straight for the next waypoint.
        if (start === fromCell && waypoints.length > 1) waypoints.shift()
        // Stop exactly where the player clicked when that point can be reached.
        if (goal === target) waypoints[waypoints.length - 1] = { x: toX, y: toY }
        this.lastSearch = {
            algorithm: this.pathAlgorithm,
            ms: performance.now() - began,
            expanded: path.expanded,
            cells: path.cells.length,
            waypoints: waypoints.length,
            reachedTarget: goal === target
        }
        return waypoints
    }

    /** Height level of the cell under a world point as `layer` sees it (-1 for water). */
    getLevelAt(worldX: number, worldY: number, layer: MovementLayer = "land"): number {
        const cell = this.clampedCell(worldX, worldY)
        const grid = this.grids[layer]
        return grid.level[grid.index(cell.x, cell.y)]
    }

    /**
     * True if a unit may be pushed (by other units) from one point to another nearby point: inside the same
     * cell, or into a neighbouring cell that is open on the same level. Never onto water, a cliff, a stair
     * or an object, and never off the map.
     */
    canShove(fromX: number, fromY: number, toX: number, toY: number, layer: MovementLayer = "land"): boolean {
        if (toX < 0 || toY < 0 || toX >= this.widthInPixels || toY >= this.heightInPixels) return false
        const grid = this.grids[layer]
        const from = this.clampedCell(fromX, fromY)
        const to = this.worldToCell(toX, toY)
        const a = grid.index(from.x, from.y)
        const b = grid.index(to.x, to.y)
        if (a === b) return true
        const level = grid.level[a]
        return grid.isOpen(a, level) && grid.isOpen(b, level)
    }

    private clampedCell(worldX: number, worldY: number): MapCell {
        const cell = this.worldToCell(worldX, worldY)
        return {
            x: Math.min(this.width - 1, Math.max(0, cell.x)),
            y: Math.min(this.height - 1, Math.max(0, cell.y))
        }
    }

    /** The three cells of a stair: its two tiles (lower level) and the plateau cell it leads to. */
    static getStairCells(stair: MapStair): StairCells {
        const upperX = stair.side === "left" ? stair.x + 1 : stair.x - 1
        return {
            top: { x: stair.x, y: stair.y },
            bottom: { x: stair.x, y: stair.y + 1 },
            upper: { x: upperX, y: stair.y }
        }
    }

    private static cellKey(x: number, y: number): string {
        return `${x},${y}`
    }

    inBounds(x: number, y: number): boolean {
        return x >= 0 && y >= 0 && x < this.width && y < this.height
    }

    worldToCell(worldX: number, worldY: number): MapCell {
        return {
            x: Math.floor(worldX / this.cellSize),
            y: Math.floor(worldY / this.cellSize)
        }
    }

    /** World position of the centre of a cell. */
    cellToWorld(x: number, y: number): { x: number, y: number } {
        return {
            x: (x + 0.5) * this.cellSize,
            y: (y + 0.5) * this.cellSize
        }
    }

    /** Height level of a cell (-1 for water and for cells outside the map). */
    getElevation(x: number, y: number): number {
        return this.inBounds(x, y) ? this.heights[y][x] : -1
    }

    getElevationAt(worldX: number, worldY: number): number {
        const cell = this.worldToCell(worldX, worldY)
        return this.getElevation(cell.x, cell.y)
    }

    /** False for water, cliffs, cells blocked by a resource and cells outside the map. */
    isWalkable(x: number, y: number): boolean {
        return this.inBounds(x, y) && this.walkable[y][x]
    }

    isWalkableAt(worldX: number, worldY: number): boolean {
        const cell = this.worldToCell(worldX, worldY)
        return this.isWalkable(cell.x, cell.y)
    }

    /** Blocks or frees a cell, for example when a building is placed or a tree is cut down. */
    setWalkable(x: number, y: number, walkable: boolean): void {
        if (!this.inBounds(x, y)) return
        this.walkable[y][x] = walkable
        this.grids.land.setWalkable(y * this.width + x, walkable)
    }

    /** Generated gold stones reserve one flat land cell in the map file. Restore it after mining. */
    restoreGoldCellOnDepletion(x: number, y: number): void {
        const level = this.getElevation(x, y)
        const north = this.getElevation(x, y - 1)
        if (level >= 0 && !(north >= 1 && north > level)) this.terrainWalkable[y][x] = true
    }

    /**
     * Blocks every cell that `area` covers by at least a third of a cell in both directions (at least the
     * cell under the centre of the area), for an entity that units must walk around: rather a little too
     * much than a gap in a wall. Returns the cells, to give back to unblockCells().
     * Several entities may overlap: a cell is free again only when all of them are gone.
     */
    blockArea(area: WorldRect): number[] {
        const overlap = this.cellSize / 3
        const first = this.worldToCell(area.left + overlap, area.top + overlap)
        const last = this.worldToCell(area.right - overlap, area.bottom - overlap)
        const cells: number[] = []
        for (let y = Math.max(0, first.y); y <= Math.min(this.height - 1, last.y); y++)
            for (let x = Math.max(0, first.x); x <= Math.min(this.width - 1, last.x); x++)
                cells.push(y * this.width + x)
        if (cells.length === 0) {
            const centre = this.clampedCell((area.left + area.right) / 2, (area.top + area.bottom) / 2)
            cells.push(centre.y * this.width + centre.x)
        }
        for (const cell of cells) {
            if (this.blockers[cell]++ === 0)
                this.setWalkable(cell % this.width, Math.floor(cell / this.width), false)
        }
        return cells
    }

    /** Frees the cells returned by blockArea(), when the entity is destroyed. */
    unblockCells(cells: number[]): void {
        for (const cell of cells) {
            if (this.blockers[cell] === 0 || --this.blockers[cell] > 0) continue
            const x = cell % this.width
            const y = Math.floor(cell / this.width)
            if (this.terrainWalkable[y][x]) this.setWalkable(x, y, true)
        }
    }

    /**
     * The free spot closest to (worldX, worldY) for something `widthCells` x `heightCells` big: every cell of
     * the block is open on one level of `layer` (land: walkable, same height, no stair tile or stair landing;
     * water: water), and none is in `taken`. Returns the world position of the block centre and its cells
     * (add them to `taken` so the next search does not reuse them), or null within `maxRadius` cells.
     */
    findFreeSpot(
        worldX: number,
        worldY: number,
        widthCells: number,
        heightCells: number,
        layer: MovementLayer = "land",
        taken: ReadonlySet<number> = new Set(),
        maxRadius = 80,
        acceptCenter?: (x: number, y: number) => boolean
    ): { x: number, y: number, cells: number[] } | null {
        const grid = this.grids[layer]
        const centre = this.clampedCell(worldX, worldY)
        const blockAt = (cx: number, cy: number): number[] | null => {
            if (acceptCenter && !acceptCenter(cx, cy)) return null
            const x0 = cx - Math.floor(widthCells / 2)
            const y0 = cy - Math.floor(heightCells / 2)
            if (x0 < 0 || y0 < 0 || x0 + widthCells > this.width || y0 + heightCells > this.height) return null
            const level = grid.level[grid.index(cx, cy)]
            const cells: number[] = []
            for (let y = y0; y < y0 + heightCells; y++) {
                for (let x = x0; x < x0 + widthCells; x++) {
                    const i = grid.index(x, y)
                    if (!grid.isOpen(i, level) || grid.isStairEntry(i) || taken.has(i)) return null
                    cells.push(i)
                }
            }
            return cells
        }
        for (let r = 0; r <= maxRadius; r++) {
            for (let dy = -r; dy <= r; dy++) {
                for (let dx = -r; dx <= r; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
                    const cells = blockAt(centre.x + dx, centre.y + dy)
                    if (!cells) continue
                    const x0 = centre.x + dx - Math.floor(widthCells / 2)
                    const y0 = centre.y + dy - Math.floor(heightCells / 2)
                    return {
                        x: (x0 + widthCells / 2) * this.cellSize,
                        y: (y0 + heightCells / 2) * this.cellSize,
                        cells
                    }
                }
            }
        }
        return null
    }

    isStairTop(x: number, y: number): boolean {
        return this.stairTops.has(GameMap.cellKey(x, y))
    }

    getSpawn(player: number): MapSpawn | undefined {
        return this.spawns.find(spawn => spawn.player === player)
    }

    /**
     * Cells a unit can step to from (x, y), in the 4 directions.
     * A unit only moves between cells of the same height. The only way to change height is a stair:
     * the top tile of a stair connects only to its bottom tile and to the plateau cell beside it.
     */
    getNeighbors(x: number, y: number): MapCell[] {
        const stair = this.stairTops.get(GameMap.cellKey(x, y))
        if (stair)
            return [stair.bottom, stair.upper].filter(cell => this.isWalkable(cell.x, cell.y))

        const result: MapCell[] = []
        for (const direction of DIRECTIONS) {
            const nx = x + direction.x
            const ny = y + direction.y
            if (!this.isWalkable(nx, ny)) continue

            const neighborStair = this.stairTops.get(GameMap.cellKey(nx, ny))
            if (neighborStair) {
                const fromBottom = neighborStair.bottom.x === x && neighborStair.bottom.y === y
                const fromUpper = neighborStair.upper.x === x && neighborStair.upper.y === y
                if (fromBottom || fromUpper)
                    result.push({ x: nx, y: ny })
                continue
            }
            if (this.heights[ny][nx] === this.heights[y][x])
                result.push({ x: nx, y: ny })
        }
        return result
    }
}
