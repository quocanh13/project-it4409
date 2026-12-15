import * as Phaser from 'phaser'
import type { Entity } from '../entities/Entity'
import type { Unit } from '../entities/units/Unit'
import type { GamePhysics } from '../scenes/GamePhysics'

const FACTION_COLORS = [0x9c9487, 0x59a9ff, 0xff6969, 0xffd36c, 0xb787ff]
const SELECTION_COLOR = 0xffffff

/** Ground rings identify factions independently of sprite colours. */
export class WorldIndicators {
    private rings: Phaser.GameObjects.Graphics

    constructor(scene: Phaser.Scene) {
        this.rings = scene.add.graphics().setDepth(49)
    }

    update(physics: GamePhysics, selectedUnits: readonly Unit[], detailedEntity?: Entity): void {
        this.rings.clear()
        const selected = new Set<Entity>(selectedUnits.filter(unit => unit.active))
        if (detailedEntity?.active) selected.add(detailedEntity)
        for (const faction of physics.factions) {
            if (!faction) continue
            for (const entity of faction.entities.getChildren() as Entity[]) {
                if (!entity.active) continue
                const width = Phaser.Math.Clamp(entity.getWidth() * .7, 20, 100)
                const height = Phaser.Math.Clamp(width * .28, 8, 24)
                const groundY = entity.y + entity.getHeight() * .4
                const color = FACTION_COLORS[faction.factionId] ?? 0x9c9487
                this.rings.fillStyle(color, .18)
                this.rings.fillEllipse(entity.x, groundY, width, height)
                this.rings.lineStyle(2, color, .9)
                this.rings.strokeEllipse(entity.x, groundY, width, height)
                if (selected.has(entity)) {
                    this.rings.lineStyle(3, SELECTION_COLOR, 1)
                    this.rings.strokeEllipse(entity.x, groundY, width + 9, height + 6)
                }
            }
        }
    }

    destroy(): void {
        this.rings.destroy()
    }
}
