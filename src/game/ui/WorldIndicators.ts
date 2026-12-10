import * as Phaser from 'phaser'
import type { Entity } from '../entities/Entity'
import type { Unit } from '../entities/units/Unit'
import type { GamePhysics } from '../scenes/GamePhysics'

/** Labels identify factions independently of the unit or building sprite colour. */
export class WorldIndicators {
    private selection: Phaser.GameObjects.Graphics
    private factionLabels = new Map<Entity, Phaser.GameObjects.Text>()

    constructor(private scene: Phaser.Scene) {
        this.selection = scene.add.graphics().setDepth(9998)
    }

    update(physics: GamePhysics, selectedUnits: readonly Unit[], detailedEntity?: Entity): void {
        const present = new Set<Entity>()
        for (const faction of physics.factions) {
            if (!faction) continue
            for (const entity of faction.entities.getChildren() as Entity[]) {
                if (!entity.active) continue
                present.add(entity)
                let label = this.factionLabels.get(entity)
                if (!label) {
                    label = this.scene.add.text(0, 0, faction.factionId === 0 ? 'N' : `F${faction.factionId}`, {
                        fontFamily: 'Arial', fontSize: '10px', fontStyle: 'bold',
                        color: '#ffffff', backgroundColor: '#1c2026', padding: { x: 2, y: 1 }
                    }).setOrigin(.5, 1).setDepth(9999)
                    this.factionLabels.set(entity, label)
                }
                label.setPosition(entity.x, entity.y - entity.getHeight() * .55)
            }
        }
        for (const [entity, label] of this.factionLabels) {
            if (present.has(entity)) continue
            label.destroy()
            this.factionLabels.delete(entity)
        }

        this.selection.clear()
        const selected = new Set<Entity>(selectedUnits.filter(unit => unit.active))
        if (detailedEntity?.active) selected.add(detailedEntity)
        for (const entity of selected) {
            const width = Phaser.Math.Clamp(entity.getWidth() * .75, 24, 100)
            const height = Phaser.Math.Clamp(width * .28, 9, 24)
            const groundY = entity.y + entity.getHeight() * .4
            this.selection.lineStyle(4, 0x1d2520, .95)
            this.selection.strokeEllipse(entity.x, groundY, width, height)
            this.selection.lineStyle(2, entity === detailedEntity ? 0xffdc79 : 0x80dcff, 1)
            this.selection.strokeEllipse(entity.x, groundY, width, height)
        }
    }

    destroy(): void {
        this.selection.destroy()
        for (const label of this.factionLabels.values()) label.destroy()
        this.factionLabels.clear()
    }
}
