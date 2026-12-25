import * as Phaser from "phaser"
import { CombatEntity } from "../entities/CombatEntity"
import { Unit } from "../entities/units/Unit"
import { ApproachingTargetState, UseAbilityState } from "../entities/units/states/UnitState"
import { GameMap } from "../terrains/GameMap"

/** Share of the overlap between two units resolved in one frame: below 1 so crowds settle smoothly. */
const STIFFNESS = 0.5
/** Fastest a unit can be shoved, in px per second, so a big overlap does not make units jump. */
const MAX_SHOVE_SPEED = 240
/** How strongly a walking unit steps aside, as a share of the overlap, to get round a unit in its way. */
const SIDESTEP = 0.6
/** How near units that fight the same enemy may stand, as a share of the usual distance: more of them reach it. */
const FIGHTING_ROOM = 0.8

interface Shove {
    index: number
    unit: Unit
    x: number
    y: number
    radius: number
    weight: number
    vx: number
    vy: number
    moving: boolean
    /** Units only touch units that are also on the ground, or also in the air, and on the same height level. */
    group: string
    dx: number
    dy: number
}

/**
 * Keeps units from standing on top of each other. Every frame, after the physics step, units that overlap
 * (circles of Unit.getCollisionRadius()) are pushed apart: the lighter unit moves more (Unit.getCollisionWeight:
 * an idle unit makes way for a walking one, a fighting unit holds its ground), and a walking unit steps
 * aside round a unit in front of it, so two units meeting head-on pass each other instead of locking.
 * Units of one side that fight the same enemy may stand closer (FIGHTING_ROOM), or those behind would not reach it.
 * A push never moves a unit onto water, a cliff, a stair or an object (GameMap.canShove), so pathfinding
 * stays valid.
 */
export class UnitCollision {
    private readonly cells = new Map<number, Shove[]>()
    private readonly lastPositions = new WeakMap<Unit, { x: number, y: number }>()

    constructor(
        scene: Phaser.Scene,
        private getUnits: () => Unit[],
        private getMap: () => GameMap | undefined
    ) {
        // Runs after the physics world has written this frame's movement back to the game objects.
        scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.update, this)
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.update, this))
    }

    private update(_time: number, delta: number): void {
        const map = this.getMap()
        if (!map) return
        const shoves = this.collect(map)
        this.keepOutOfObjects(map, shoves)
        if (shoves.length < 2) {
            this.rememberPositions(shoves)
            return
        }
        const bucket = map.cellSize * 2
        this.cells.clear()
        let maxRadius = 0
        for (const shove of shoves) {
            maxRadius = Math.max(maxRadius, shove.radius)
            const key = this.key(Math.floor(shove.x / bucket), Math.floor(shove.y / bucket))
            const list = this.cells.get(key)
            if (list) list.push(shove)
            else this.cells.set(key, [shove])
        }
        const reach = Math.ceil((maxRadius * 2) / bucket)
        for (const a of shoves) {
            const bx = Math.floor(a.x / bucket)
            const by = Math.floor(a.y / bucket)
            for (let y = by - reach; y <= by + reach; y++) {
                for (let x = bx - reach; x <= bx + reach; x++) {
                    const list = this.cells.get(this.key(x, y))
                    if (!list) continue
                    for (const b of list) {
                        // Each pair once.
                        if (b.index <= a.index) continue
                        if (a.group !== b.group) continue
                        this.separate(a, b)
                    }
                }
            }
        }
        const limit = MAX_SHOVE_SPEED * Math.min(delta, 100) / 1000
        for (const shove of shoves) this.apply(map, shove, limit)
        this.rememberPositions(shoves)
    }

    private keepOutOfObjects(map: GameMap, shoves: Shove[]): void {
        for (const shove of shoves) {
            const layer = shove.unit.getMovementLayer()
            if (!layer || !shove.moving) continue
            const previous = this.lastPositions.get(shove.unit)
            if (!previous || map.canMoveSegment(previous.x, previous.y, shove.unit.x, shove.unit.y, layer)) continue
            const body = shove.unit.body as Phaser.Physics.Arcade.Body
            shove.unit.setPosition(previous.x, previous.y)
            body.updateFromGameObject()
            shove.unit.setVelocity(0, 0)
            shove.x = body.center.x
            shove.y = body.center.y
            shove.vx = shove.vy = 0
            shove.moving = false
        }
    }

    private rememberPositions(shoves: Shove[]): void {
        for (const shove of shoves)
            this.lastPositions.set(shove.unit, { x: shove.unit.x, y: shove.unit.y })
    }

    private collect(map: GameMap): Shove[] {
        const shoves: Shove[] = []
        for (const unit of this.getUnits()) {
            const body = unit.body as Phaser.Physics.Arcade.Body | null
            if (!unit.active || !body) continue
            if (unit.getBoat()) {
                // It goes ashore somewhere else: where it got on is no place to put it back to.
                this.lastPositions.delete(unit)
                continue
            }
            const layer = unit.getMovementLayer()
            const x = body.center.x
            const y = body.center.y
            shoves.push({
                index: shoves.length,
                unit, x, y,
                radius: unit.getCollisionRadius(),
                weight: unit.getCollisionWeight(),
                vx: body.velocity.x,
                vy: body.velocity.y,
                moving: body.velocity.x !== 0 || body.velocity.y !== 0,
                group: `${layer ? "ground" : "air"}:${map.getAltitudeLevelAt(x, y)}`,
                dx: 0,
                dy: 0
            })
        }
        return shoves
    }

    private separate(a: Shove, b: Shove): void {
        let nx = b.x - a.x
        let ny = b.y - a.y
        const distance = Math.hypot(nx, ny)
        const reach = a.radius + b.radius
        if (distance >= reach) return
        const overlap = reach * this.roomBetween(a.unit, b.unit) - distance
        if (overlap <= 0) return
        if (distance > 1e-6) {
            nx /= distance
            ny /= distance
        } else {
            // Exactly on top of each other: a different direction for every pair, so a stack of units
            // spreads out in a ring rather than along one line.
            const angle = (a.index * 7 + b.index * 13) * 2.399963
            nx = Math.cos(angle)
            ny = Math.sin(angle)
        }
        const push = overlap * STIFFNESS
        const shareA = b.weight / (a.weight + b.weight)
        a.dx -= nx * push * shareA
        a.dy -= ny * push * shareA
        b.dx += nx * push * (1 - shareA)
        b.dy += ny * push * (1 - shareA)
        this.sidestep(a, nx, ny, overlap)
        this.sidestep(b, -nx, -ny, overlap)
    }

    /** The share of the usual distance that two units keep. */
    private roomBetween(a: Unit, b: Unit): number {
        if (a.factionId !== b.factionId) return 1
        const target = this.enemyOf(a)
        return target && target === this.enemyOf(b) ? FIGHTING_ROOM : 1
    }

    /** The enemy that a unit attacks, or is on its way to attack. */
    private enemyOf({ unitState, factionId }: Unit): CombatEntity | undefined {
        if (!(unitState instanceof UseAbilityState) && !(unitState instanceof ApproachingTargetState)) return undefined
        const target = unitState.getTarget()
        return target instanceof CombatEntity && target.factionId !== factionId ? target : undefined
    }

    /** A walking unit with another unit ahead of it (towards nx, ny) steps to the side the other is not on. */
    private sidestep(shove: Shove, nx: number, ny: number, overlap: number): void {
        if (!shove.moving) return
        const speed = Math.hypot(shove.vx, shove.vy)
        const fx = shove.vx / speed
        const fy = shove.vy / speed
        if (fx * nx + fy * ny <= 0.2) return // the other unit is beside or behind
        // Right of the heading is (-fy, fx) in screen coordinates (y down). Go to the free side; when the
        // other unit is dead ahead, both keep right and pass each other.
        const side = fx * ny - fy * nx > 0.05 ? -1 : 1
        shove.dx += -fy * side * overlap * SIDESTEP
        shove.dy += fx * side * overlap * SIDESTEP
    }

    private apply(map: GameMap, shove: Shove, limit: number): void {
        let { dx, dy } = shove
        const length = Math.hypot(dx, dy)
        if (length < 0.01) return
        if (length > limit) {
            dx *= limit / length
            dy *= limit / length
        }
        const unit = shove.unit
        const layer = unit.getMovementLayer()
        // The terrain is checked where the unit's path is (unit.x, unit.y), not at the centre of its body: that is
        // up to a pixel off, enough to leave the unit on a closed cell that it finds no way out of.
        const { x, y } = unit
        // One axis at a time, so a unit slides along a wall instead of stopping (or crossing a corner).
        if (map.canShove(unit.x, unit.y, unit.x + dx, unit.y, layer)) unit.x += dx
        if (map.canShove(unit.x, unit.y, unit.x, unit.y + dy, layer)) unit.y += dy
        if (x === unit.x && y === unit.y) return
        ;(unit.body as Phaser.Physics.Arcade.Body).updateFromGameObject()
    }

    private key(x: number, y: number): number {
        return (y + 1024) * 4096 + (x + 1024)
    }
}
