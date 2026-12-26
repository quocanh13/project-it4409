import * as Phaser from "phaser"
import { NavGrid, NEIGHBOR_BUFFER_SIZE, NONE } from "../pathfinding/NavGrid"
import { Pathfinder } from "../pathfinding/Pathfinder"
import { segmentIsClear, smoothPath } from "../pathfinding/PathSmoother"
import { getOpaqueBounds } from "../pathfinding/opaqueBounds"
import { MapGridData, MovementLayer } from "../types/maps"
import { Entity } from "../entities/Entity"
import { Building } from "../entities/buildings/Building"
import { Gold } from "../entities/resources/Gold"
import { Tree } from "../entities/resources/Tree"
import { Sheep } from "../entities/resources/Sheep"
import { Pig } from "../entities/resources/Pig"
import { Resource } from "../entities/resources/Resource"
import { Unit } from "../entities/units/Unit"
import { FlyingUnit } from "../entities/units/FlyingUnit"
import { RangedUnit } from "../entities/units/RangedUnit"
import type { GameScene } from "../scenes/GameScene"

export type { MovementLayer } from "../types/maps"

/** A point of a path. `altitudeLevel` is the height of the terrain there: 0 ground, 1..3 plateaus (-1 water). */
export interface PathPoint {
    x: number,
    y: number,
    altitudeLevel: number
}

export interface WorldRect {
    left: number,
    top: number,
    right: number,
    bottom: number
}

/** Size (px) of a cell of the grid of a world without a map. */
export const FLAT_CELL_SIZE = 32

/**
 * The part of the drawn art of a sprite that stands on the ground, as shares of its width and height,
 * counted from the bottom. Buildings and gold are walked around; the same footprint is what trees,
 * gold and buildings take up when something is placed.
 */
const BUILDING_FOOTPRINT = { width: 0.9, height: 0.45, padding: 8 }
const GOLD_FOOTPRINT = { width: 0.85, height: 0.5, padding: 4 }
const TREE_FOOTPRINT = { width: 0.35, height: 0.18, padding: 0 }
const TREE_WALK_FOOTPRINT = { width: 0.45, height: 0.2, padding: 4 }
const ANIMAL_FOOTPRINT = { width: 0.65, height: 0.3, padding: 3 }
/** How often (ms) the obstacles are brought up to date with the buildings and gold that exist. */
const SYNC_INTERVAL = 250

interface Footprint {
    width: number,
    height: number,
    padding: number
}

/**
 * The map of a game: the terrain (height levels, stairs, water, cliffs) and what stands on it.
 *
 * - findPath(): the way from one point to another around the obstacles that block walking;
 * - getAltitudeLevelAt(): the height level of the terrain at a point;
 * - canPlaceObject(): whether a rectangle is free to put something on.
 *
 * What blocks what:
 *
 * |                              | blocks walking | blocks placing |
 * |------------------------------|----------------|----------------|
 * | terrain of another height    | yes (stairs only) | yes         |
 * | Building, Gold               | yes            | yes            |
 * | Tree, Sheep, Pig             | yes            | yes            |
 * | Unit                         | no             | yes            |
 * | decoration                   | no             | no             |
 *
 * Buildings and resources register themselves here from the scene (syncObstacles), the entities know nothing of
 * the map. Positions are in world pixels.
 */
export class GameMap {
    readonly width: number
    readonly height: number
    /** `terrain`: 1 where the terrain itself, without the objects on it, lets a unit of the layer stand. */
    private readonly layers: Record<MovementLayer, { grid: NavGrid, pathfinder: Pathfinder, terrain: Uint8Array }>
    /** The cells blocked by buildings and solid resources. */
    private readonly obstacles = new Map<Entity, number[]>()
    /** Number of obstacles on each cell. */
    private readonly blockers: Uint16Array
    private nextSync = 0

    constructor(private scene: GameScene, data: MapGridData, readonly cellSize: number) {
        this.width = data.width
        this.height = data.height
        const layer = (grid: NavGrid) => ({ grid, pathfinder: new Pathfinder(grid), terrain: grid.walkable.slice() })
        const land = layer(new NavGrid(data))
        // Fish: the land and every water cell, which counts as ground level, so that they go ashore where the land
        // is as low as the water but not up a cliff. A world without water has only one layer.
        const isWater = (x: number, y: number) => data.heights[y][x] < 0
        const amphibious = data.heights.some(row => row.some(height => height < 0)) ? layer(new NavGrid({
            ...data,
            heights: data.heights.map((row, y) => row.map((height, x) => isWater(x, y) ? 0 : height)),
            walkable: data.walkable.map((row, y) => row.map((open, x) => isWater(x, y) ? 1 : open))
        })) : land
        // Boats: the water cells only.
        const water = layer(new NavGrid({
            ...data,
            heights: data.heights.map(row => row.map(() => 0)),
            walkable: data.walkable.map((row, y) => row.map((_, x) => isWater(x, y) ? 1 : 0)),
            stairs: []
        }))
        this.layers = { land, amphibious, water }
        this.blockers = new Uint16Array(this.width * this.height)
    }

    /** A flat world without terrain: only obstacles are in the way. */
    static flat(scene: GameScene, widthInPixels: number, heightInPixels: number, cellSize = FLAT_CELL_SIZE): GameMap {
        const width = Math.ceil(widthInPixels / cellSize)
        const height = Math.ceil(heightInPixels / cellSize)
        const rows = (value: number) => Array.from({ length: height }, () => new Array<number>(width).fill(value))
        return new GameMap(scene, { width, height, heights: rows(0), walkable: rows(1), stairs: [] }, cellSize)
    }

    get widthInPixels(): number {
        return this.width * this.cellSize
    }

    get heightInPixels(): number {
        return this.height * this.cellSize
    }

    /** World position of the centre of a cell. */
    cellToWorld(x: number, y: number): { x: number, y: number } {
        return { x: (x + 0.5) * this.cellSize, y: (y + 0.5) * this.cellSize }
    }

    // ---------------------------------------------------------------- height
    /** The height level of the terrain at a point: 0 ground, 1..3 plateaus, -1 water or outside the map. */
    getAltitudeLevelAt(x: number, y: number): number {
        if (x < 0 || y < 0 || x >= this.widthInPixels || y >= this.heightInPixels) return -1
        return this.layers.land.grid.level[this.cellAt(x, y)]
    }

    /**
     * Gives every unit and building the height of the terrain it is on now: melee units only reach targets
     * of their own level, so the levels have to follow the units over the stairs. Over water (fish, flying
     * units) a unit keeps the level it has; an archer on a building has the level of the building.
     */
    syncAltitudes(): void {
        const gamePhysics = this.scene.gamePhysics
        if (!gamePhysics) return
        const follow = (entity: Entity, x: number, y: number) => {
            const level = this.getAltitudeLevelAt(x, y)
            if (level >= 0) entity.altitudeLevel = level
        }
        for (const faction of gamePhysics.factions) {
            if (!faction) continue
            for (const object of faction.buildings.getChildren()) {
                const building = object as Building
                // On its ground, which is all of one height (see canPlaceObject): its centre may lie over the terrain behind it.
                follow(building, building.x, building.y + building.getHeight() * 0.3)
            }
            for (const object of faction.units.getChildren()) {
                const unit = object as Unit
                const base = unit instanceof RangedUnit ? unit.getRangedBuilding() : undefined
                if (base) unit.altitudeLevel = base.altitudeLevel
                else follow(unit, unit.x, unit.y)
            }
        }
    }

    isWater(x: number, y: number): boolean {
        return this.layers.water.terrain[this.cellAt(x, y)] === 1
    }

    // ---------------------------------------------------------------- paths
    /** Whether a unit of a layer that stands on (x0, y0) finds a way to (x1, y1). An object that takes up the place
     * (a tree, a building) does not count: the way then leads beside it. Terrain nobody of the layer stands on does. */
    canReach(x0: number, y0: number, x1: number, y1: number, layer: MovementLayer): boolean {
        const { grid, terrain } = this.layers[layer]
        const to = this.cellAt(x1, y1)
        if (terrain[to] !== 1) return false
        const start = grid.nearestWalkable(this.cellAt(x0, y0)), goal = grid.nearestWalkable(to)
        return start !== NONE && goal !== NONE && grid.canReach(start, goal)
    }

    /** The place nearest to (x, y) from which a unit of a layer finds a way to (x1, y1). */
    nearestWithWayTo(x: number, y: number, x1: number, y1: number, layer: MovementLayer): { x: number, y: number } | undefined {
        const { grid } = this.layers[layer]
        const there = grid.nearestWalkable(this.cellAt(x1, y1)), wanted = this.cellAt(x, y)
        const cell = there === NONE ? NONE : grid.nearestReachable(there, wanted)
        if (cell === wanted) return { x, y }
        return cell === NONE ? undefined : this.cellToWorld(cell % this.width, Math.floor(cell / this.width))
    }

    /** The centre of the open low ground (for boats: water) nearest to (x, y), at most `range` px away. */
    nearestStand(x: number, y: number, layer: MovementLayer, range: number): { x: number, y: number } | undefined {
        const cell = this.layers[layer].grid.nearestOpenOn(this.cellAt(x, y), 0, Math.ceil(range / this.cellSize))
        if (cell === NONE) return undefined
        const centre = this.cellToWorld(cell % this.width, Math.floor(cell / this.width))
        return Math.hypot(centre.x - x, centre.y - y) <= range ? centre : undefined
    }

    /**
     * The way from (x0, y0) to (x1, y1): a unit can walk straight from each point to the next without
     * meeting a building or gold, or leaving its height level except over a stair (Jump Point Search, then
     * the waypoints a unit does not need are removed). The first point is the start and the last the
     * destination, or, when that cannot be reached (water, a cliff, another island), the centre of the closest
     * cell that can. Empty when the unit cannot move at all.
     *
     * An obstacle containing the start is opened temporarily so a unit can walk out. Ability paths may also
     * open their target's footprint; ordinary movement chooses a reachable point outside it.
     */
    findPath(x0: number, y0: number, x1: number, y1: number,
        layer: MovementLayer = "land", allowBlockedGoal = true): PathPoint[] {
        const { grid, pathfinder } = this.layers[layer]
        const from = this.cellAt(x0, y0)
        const to = this.cellAt(x1, y1)
        // A movement order stops outside an occupied destination; ability paths may still
        // approach their target through its temporarily opened footprint.
        const requestedGoal = !allowBlockedGoal && grid.walkable[to] === 0
            ? grid.nearestWalkable(to) : to
        if (requestedGoal === NONE) return []
        const entered = [...this.obstacles.values()].filter(cells =>
            cells.includes(from) || (allowBlockedGoal && cells.includes(to)))
        for (const cells of entered) this.count(cells, -1)
        try {
            const start = grid.nearestWalkable(from)
            if (start === NONE) return []
            const goal = grid.nearestReachable(start, requestedGoal)
            if (goal === NONE) return []
            const path = pathfinder.jps(start, goal)
            if (path.cells.length === 0) return []
            const cells = smoothPath(grid, path.cells)
            const point = (cell: number) => ({
                x: (cell % this.width + 0.5) * this.cellSize,
                y: (Math.floor(cell / this.width) + 0.5) * this.cellSize,
                altitudeLevel: grid.level[cell]
            })
            const points = cells.map(point)
            // Begin exactly where the unit stands, end exactly where it was sent when that can be reached.
            points[0] = { x: x0, y: y0, altitudeLevel: grid.level[start] }
            if (goal === to) points[points.length - 1] = { x: x1, y: y1, altitudeLevel: grid.level[goal] }
            return points
        } finally {
            for (const cells of entered) this.count(cells, 1)
        }
    }

    /**
     * `count` places around (x, y) for units that were sent there together, so that they do not end up on one
     * spot: a square grid `spacing` apart, nearest first. Only places a unit can walk straight to from (x, y)
     * are used (same height level, nothing in between); when there are too few, as in a forest, the rest get the
     * nearest open cells by walking distance, so that nobody is sent to a place that is taken. A blocked click is moved to the nearest open cell
     * before formation slots are calculated. Without a layer (flying units) all of the map is open.
     * Places nearer than `spacing` to one of `taken` are left out: units of another layer were sent there.
     */
    formationAround(x: number, y: number, count: number, spacing: number, layer?: MovementLayer,
        taken: readonly { x: number, y: number }[] = []): { x: number, y: number }[] {
        const grid = layer ? this.layers[layer].grid : undefined
        const cell = this.cellAt(x, y)
        const anchor = grid ? grid.nearestOpen(cell) : cell
        if (anchor === NONE) return Array.from({ length: count }, () => ({ x, y }))
        if (grid && anchor !== cell) ({ x, y } = this.cellToWorld(anchor % this.width, Math.floor(anchor / this.width)))
        const level = grid ? grid.level[anchor] : 0
        const open = (px: number, py: number) => {
            if (px < 0 || py < 0 || px >= this.widthInPixels || py >= this.heightInPixels) return false
            return !grid || segmentIsClear(grid, x / this.cellSize, y / this.cellSize, px / this.cellSize, py / this.cellSize, level)
        }
        const isFree = (px: number, py: number) =>
            taken.every(place => Math.hypot(place.x - px, place.y - py) >= spacing)
        const rings = Math.ceil(Math.sqrt(count + taken.length)) + 3
        const places: { x: number, y: number, distance: number }[] = []
        for (let row = -rings; row <= rings; row++) {
            for (let column = -rings; column <= rings; column++) {
                const px = x + column * spacing, py = y + row * spacing
                if (open(px, py) && isFree(px, py)) places.push({ x: px, y: py, distance: Math.hypot(column, row) })
            }
        }
        places.sort((a, b) => a.distance - b.distance || a.y - b.y || a.x - b.x)
        const chosen = places.slice(0, count).map(place => ({ x: place.x, y: place.y }))
        if (grid && chosen.length < count) this.addNearestCells(grid, anchor, chosen, count, spacing, isFree)
        while (chosen.length < count) chosen.push({ x, y })
        return chosen
    }

    /** Fills `places` up to `count` with the centres of the cells nearest to `from` on foot that keep `spacing`
     * from the places already there. */
    private addNearestCells(grid: NavGrid, from: number, places: { x: number, y: number }[], count: number, spacing: number,
        isFree: (x: number, y: number) => boolean): void {
        const seen = new Set([from])
        const queue = [from]
        const out = new Int32Array(NEIGHBOR_BUFFER_SIZE)
        const cost = new Float64Array(NEIGHBOR_BUFFER_SIZE)
        for (let head = 0; head < queue.length && places.length < count; head++) {
            const cell = queue[head]
            const centre = this.cellToWorld(cell % this.width, Math.floor(cell / this.width))
            // Stairs stay free for those who pass.
            if (!grid.isStairTop(cell) && !grid.isStairEntry(cell) && isFree(centre.x, centre.y)
                && places.every(place => Math.hypot(place.x - centre.x, place.y - centre.y) >= spacing)) places.push(centre)
            const links = grid.neighbors(cell, false, out, cost)
            for (let i = 0; i < links; i++) {
                if (seen.has(out[i])) continue
                seen.add(out[i])
                queue.push(out[i])
            }
        }
    }

    /** Whether a moving unit stays on its terrain layer and outside solid objects. */
    canMoveSegment(x0: number, y0: number, x1: number, y1: number, layer: MovementLayer): boolean {
        if (x1 < 0 || y1 < 0 || x1 >= this.widthInPixels || y1 >= this.heightInPixels) return false
        const grid = this.layers[layer].grid
        const from = this.cellAt(x0, y0)
        const to = this.cellAt(x1, y1)
        if (this.blockers[from] > 0) return this.canLeaveObject(x0, y0, x1, y1, layer)
        if (grid.isStairTop(from) || grid.isStairTop(to)) {
            if (from === to) return grid.walkable[to] === 1
            const adjacent = new Int32Array(10)
            const costs = new Float64Array(10)
            const count = grid.neighbors(from, false, adjacent, costs)
            for (let i = 0; i < count; i++) if (adjacent[i] === to) return true
            return false
        }
        return segmentIsClear(grid, x0 / this.cellSize, y0 / this.cellSize,
            x1 / this.cellSize, y1 / this.cellSize, grid.level[from])
    }

    /** canMoveSegment for a unit inside an object, such as the building that made it: the cells of that object are
     * open to it, as they are to findPath(), so that it can walk out; those of other objects are not. */
    private canLeaveObject(x0: number, y0: number, x1: number, y1: number, layer: MovementLayer): boolean {
        const { grid, terrain } = this.layers[layer]
        const from = this.cellAt(x0, y0)
        const to = this.cellAt(x1, y1)
        // On ground that nobody can stand on, any way off it will do.
        if (terrain[from] !== 1) return grid.walkable[to] === 1 || to === from
        // The object stands at the foot or the head of a stair, or on the stair.
        const leadsTo = (top: number, cell: number) =>
            grid.isStairTop(top) && (cell === top || grid.stairBottom[top] === cell || grid.stairUpper[top] === cell)
        if (leadsTo(to, from)) return grid.walkable[to] === 1 || to === from
        if (leadsTo(from, to)) return grid.walkable[to] === 1
        // How many of the objects around the unit stand on each of their cells.
        const own = new Map<number, number>()
        for (const cells of this.obstacles.values())
            if (cells.includes(from)) for (const cell of cells) own.set(cell, (own.get(cell) ?? 0) + 1)
        const isOpenAt = (x: number, y: number, level: number) => {
            if (grid.isOpenAt(x, y, level)) return true
            if (x < 0 || y < 0 || x >= this.width || y >= this.height) return false
            const cell = y * this.width + x
            return own.get(cell) === this.blockers[cell] && terrain[cell] === 1 && grid.level[cell] === level
        }
        return segmentIsClear({ isOpenAt }, x0 / this.cellSize, y0 / this.cellSize,
            x1 / this.cellSize, y1 / this.cellSize, grid.level[from])
    }

    /** True when a movement segment enters a registered building or solid resource. */
    crossesObject(x0: number, y0: number, x1: number, y1: number): boolean {
        // A unit spawned inside an object must still be able to leave it.
        if (this.blockers[this.cellAt(x0, y0)] > 0) return false
        const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (this.cellSize / 3)))
        for (let step = 1; step <= steps; step++) {
            const x = x0 + (x1 - x0) * step / steps
            const y = y0 + (y1 - y0) * step / steps
            if (x < 0 || y < 0 || x >= this.widthInPixels || y >= this.heightInPixels) return true
            if (this.blockers[this.cellAt(x, y)] > 0) return true
        }
        return false
    }

    // ---------------------------------------------------------------- placing
    /**
     * True if something `width` x `height` big, centred on (x, y), can be put there: the rectangle lies on
     * land of one height level (no water, cliff or stair, and not across two levels) and touches no building,
     * resource (Gold, Tree, Sheep, Pig) or unit. Decorations do not count. Flying units are not on the ground
     * and do not count either.
     */
    canPlaceObject(x: number, y: number, width: number, height: number): boolean {
        const area = { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 }
        if (area.left < 0 || area.top < 0 || area.right > this.widthInPixels || area.bottom > this.heightInPixels) return false
        if (!this.isGroundFree(area)) return false
        const gamePhysics = this.scene.gamePhysics
        if (!gamePhysics) return true
        const hits = (entity: Entity) => entity.active && this.overlaps(area, this.getFootprint(entity))
        for (const faction of gamePhysics.factions) {
            if (!faction) continue
            for (const building of faction.buildings.getChildren()) if (hits(building as Entity)) return false
            for (const unit of faction.units.getChildren())
                if (!(unit instanceof FlyingUnit) && hits(unit as Entity)) return false
        }
        for (const resource of gamePhysics.resources.getChildren()) if (hits(resource as Resource)) return false
        return true
    }

    /**
     * True if a resource can be put on the map with (column, row) as its base cell (the bottom middle one, or the left
     * of the two middle ones, see GameScene.createMapResources). Its cells (`width` x `height`) and those around them
     * (`side` on its left and right) are open land of one height level, without water, stair, building or resource, so
     * that there stays a way past it, and no unit stands on them. `crownRows`, for a tree: the rows above its cells
     * that it covers too, where nothing but other trees may be; anything else is not put behind a tree.
     */
    canPlaceResource(column: number, row: number, [width, height]: readonly [number, number], side = 1, crownRows?: number): boolean {
        const left = column - Math.floor((width - 1) / 2), top = row - height + 1
        if (left < side || top < 1 || left + width + side > this.width || row > this.height - 2) return false
        const { grid } = this.layers.land
        for (let y = top - 1; y <= row + 1; y++)
            for (let x = left - side; x < left + width + side; x++) if (grid.walkable[y * this.width + x] !== 1) return false
        const size = this.cellSize
        const area = { left: left * size, right: (left + width) * size, top: top * size, bottom: (row + 1) * size }
        if (!this.isGroundFree({ left: area.left - side * size, right: area.right + side * size, top: area.top - size, bottom: area.bottom + size })
            || !this.canPlaceObject((area.left + area.right) / 2, (area.top + area.bottom) / 2, width * size, height * size)) return false
        const { factions, resources } = this.scene.gamePhysics
        if (crownRows === undefined) return !resources.getChildren().some(object => object instanceof Tree && object.active
            && this.overlaps(area, { left: object.x - size, right: object.x + size, top: object.y - object.getHeight() / 2, bottom: object.y + object.getHeight() / 2 }))
        const crown = { ...area, top: area.top - crownRows * size }
        const hides = (entity: Entity) => entity.active && this.overlaps(crown, this.getFootprint(entity))
        return !resources.getChildren().some(object => !(object instanceof Tree) && hides(object as Resource))
            && !factions.some(faction => faction?.buildings.getChildren().some(object => hides(object as Building)))
    }

    /** True if every cell under the area is plain land (no stair) of the same height level. */
    private isGroundFree(area: WorldRect): boolean {
        const grid = this.layers.land.grid
        const eps = 1e-6
        const x0 = Math.floor(area.left / this.cellSize), x1 = Math.floor((area.right - eps) / this.cellSize)
        const y0 = Math.floor(area.top / this.cellSize), y1 = Math.floor((area.bottom - eps) / this.cellSize)
        const level = grid.level[y0 * this.width + x0]
        for (let cy = y0; cy <= y1; cy++) {
            for (let cx = x0; cx <= x1; cx++) {
                const cell = cy * this.width + cx
                if (this.layers.land.terrain[cell] !== 1 || grid.level[cell] !== level || grid.isStairEntry(cell) || grid.isStairTop(cell))
                    return false
            }
        }
        return true
    }

    // ---------------------------------------------------------------- obstacles
    /** Registers the solid objects that appeared and frees the cells of those that are gone. Call it
     * every frame; it only works a few times a second (or at once with `force`). */
    syncObstacles(time: number, force = false): void {
        if (!force && time < this.nextSync) return
        this.nextSync = time + SYNC_INTERVAL
        for (const [entity, cells] of this.obstacles) {
            if (entity.active && entity.scene) continue
            this.obstacles.delete(entity)
            this.count(cells, -1)
        }
        const gamePhysics = this.scene.gamePhysics
        if (!gamePhysics) return
        const register = (entity: Entity, footprint: Footprint) => {
            if (!entity.active || this.obstacles.has(entity)) return
            this.addObstacle(entity, this.footprintRect(entity, footprint, true))
        }
        for (const faction of gamePhysics.factions)
            if (faction) for (const building of faction.buildings.getChildren()) register(building as Building, BUILDING_FOOTPRINT)
        for (const resource of gamePhysics.resources.getChildren()) {
            if (resource instanceof Gold) register(resource, GOLD_FOOTPRINT)
            else if (resource instanceof Tree) register(resource, TREE_WALK_FOOTPRINT)
            else if (resource instanceof Sheep || resource instanceof Pig) register(resource, ANIMAL_FOOTPRINT)
        }
    }

    /** Blocks every cell the area covers by at least a third of a cell in both directions (at least the cell
     * under its centre): rather a little too much than a gap in a wall. */
    private addObstacle(owner: Entity, area: WorldRect): void {
        const overlap = this.cellSize / 3
        const column = (x: number) => Math.min(this.width - 1, Math.max(0, Math.floor(x / this.cellSize)))
        const row = (y: number) => Math.min(this.height - 1, Math.max(0, Math.floor(y / this.cellSize)))
        const cells: number[] = []
        for (let y = row(area.top + overlap); y <= row(area.bottom - overlap); y++)
            for (let x = column(area.left + overlap); x <= column(area.right - overlap); x++)
                cells.push(y * this.width + x)
        if (cells.length === 0) cells.push(this.cellAt((area.left + area.right) / 2, (area.top + area.bottom) / 2))
        this.obstacles.set(owner, cells)
        this.count(cells, 1)
    }

    private count(cells: number[], change: 1 | -1): void {
        for (const cell of cells) {
            this.blockers[cell] += change
            for (const { grid, terrain } of Object.values(this.layers))
                grid.setWalkable(cell, this.blockers[cell] === 0 && terrain[cell] === 1)
        }
    }

    // ---------------------------------------------------------------- geometry
    /** What an entity takes up on the ground. */
    private getFootprint(entity: Entity): WorldRect {
        if (entity instanceof Building) return this.footprintRect(entity, { ...BUILDING_FOOTPRINT, padding: 0 }, false)
        if (entity instanceof Gold) return this.footprintRect(entity, { ...GOLD_FOOTPRINT, padding: 0 }, false)
        if (entity instanceof Tree) return this.footprintRect(entity, TREE_FOOTPRINT, false)
        const body = entity.body as Phaser.Physics.Arcade.Body
        return { left: body.x, top: body.y, right: body.right, bottom: body.bottom }
    }

    /** The ground part of the drawn art of a sprite: `widthShare` of its width, `heightShare` of its height,
     * from its bottom, measured on the solid pixels of its current frame. A building is measured on its finished
     * picture, also while it is being built: the ground it takes does not change. */
    private footprintRect(entity: Entity, footprint: Footprint, forWalking: boolean): WorldRect {
        const [texture, frame] = entity instanceof Building ? [entity.getDefaultSpritesheet().key, 0]
            : [entity.texture.key, entity.frame.name]
        const art = getOpaqueBounds(entity.scene, texture, frame)
        const scaleX = entity.scaleX, scaleY = entity.scaleY
        const frameLeft = entity.x - entity.displayWidth * entity.originX
        const frameTop = entity.y - entity.displayHeight * entity.originY
        const artLeft = entity.flipX ? entity.frame.cutWidth - art.right : art.left
        const centre = frameLeft + (artLeft + (art.right - art.left) / 2) * scaleX
        const bottom = frameTop + art.bottom * scaleY
        const half = (art.right - art.left) * scaleX * footprint.width / 2 + footprint.padding
        const pad = forWalking ? footprint.padding : 0
        return {
            left: centre - half,
            right: centre + half,
            top: bottom - (art.bottom - art.top) * scaleY * footprint.height - pad,
            bottom: bottom + pad
        }
    }

    private overlaps(a: WorldRect, b: WorldRect): boolean {
        return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    }

    private cellAt(x: number, y: number): number {
        const column = Math.min(this.width - 1, Math.max(0, Math.floor(x / this.cellSize)))
        const row = Math.min(this.height - 1, Math.max(0, Math.floor(y / this.cellSize)))
        return row * this.width + column
    }
}
