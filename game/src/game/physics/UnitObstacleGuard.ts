import * as Phaser from "phaser"
import { Unit } from "../entities/units/Unit"
import { GameMap } from "../terrains/GameMap"

/**
 * Keeps walking units off water, cliffs, buildings and solid resources. Every frame, after the physics step,
 * a unit whose movement crossed one of them (GameMap.canMoveSegment) is put back where it was and stopped.
 * Units are no obstacle to each other: they may walk through and stand on top of one another.
 */
export class UnitObstacleGuard {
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

    private update(): void {
        const map = this.getMap()
        if (!map) return
        for (const unit of this.getUnits()) {
            const body = unit.body as Phaser.Physics.Arcade.Body | null
            if (!unit.active || !body) continue
            if (unit.getBoat()) {
                // It goes ashore somewhere else: where it got on is no place to put it back to.
                this.lastPositions.delete(unit)
                continue
            }
            this.keepOutOfObjects(map, unit, body)
            this.lastPositions.set(unit, { x: unit.x, y: unit.y })
        }
    }

    private keepOutOfObjects(map: GameMap, unit: Unit, body: Phaser.Physics.Arcade.Body): void {
        const layer = unit.getMovementLayer()
        if (!layer || (body.velocity.x === 0 && body.velocity.y === 0)) return
        const previous = this.lastPositions.get(unit)
        if (!previous || map.canMoveSegment(previous.x, previous.y, unit.x, unit.y, layer)) return
        unit.setPosition(previous.x, previous.y)
        body.updateFromGameObject()
        unit.setVelocity(0, 0)
    }
}
