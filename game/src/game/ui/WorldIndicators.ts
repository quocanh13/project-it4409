import * as Phaser from 'phaser'
import type { Entity } from '../entities/Entity'
import type { Building } from '../entities/buildings/Building'
import { getOpaqueBounds } from '../entities/opaqueBounds'
import type { Unit } from '../entities/units/Unit'
import type { GamePhysics } from '../scenes/GamePhysics'

const FACTION_COLORS = [0x9c9487, 0x59a9ff, 0xff6969, 0xffd36c, 0xb787ff]
const SELECTION_COLOR = 0xffffff
/** Width of a ring, as a share of the width of the drawn entity: it shows on both sides of it. */
const RING_WIDTH = 1.2
const MIN_RING_WIDTH = 24
/** Height of a ring, as a share of its width. */
const RING_FLATNESS = .32
/** How much of its height a ring shows below the foot of the entity, and at most how far (px): the ring of a large
 * building lies round its walls, not in front of them. */
const RING_BELOW_FOOT = .3
const MAX_BELOW_FOOT = 14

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
                const { x, y: groundY, width, height } = this.getRing(entity as Unit | Building)
                const color = FACTION_COLORS[faction.factionId] ?? 0x9c9487
                this.rings.fillStyle(color, .18)
                this.rings.fillEllipse(x, groundY, width, height)
                // Thicker on large rings, which would look faint.
                this.rings.lineStyle(Phaser.Math.Clamp(width / 60, 2, 5), color, .9)
                this.rings.strokeEllipse(x, groundY, width, height)
                if (selected.has(entity)) {
                    this.rings.lineStyle(3, SELECTION_COLOR, 1)
                    this.rings.strokeEllipse(x, groundY, width + 9, height + 6)
                }
            }
        }
    }

    /** The ring under the feet of an entity. It is measured on what is drawn of it, not on its frame, which has empty
     * space around it, and on its first idle frame, so that it does not change with the animation. */
    private getRing(entity: Unit | Building): { x: number, y: number, width: number, height: number } {
        const { key } = entity.getDefaultSpritesheet()
        const frame = entity.scene.textures.getFrame(key, 0)
        const art = getOpaqueBounds(entity.scene, key, frame.name)
        const width = Math.max((art.right - art.left) * entity.scaleX * RING_WIDTH, MIN_RING_WIDTH)
        const height = width * RING_FLATNESS
        const foot = entity.y + (art.bottom - frame.cutHeight / 2) * entity.scaleY
        // Round the middle of the frame, where the body stands: that of the art may be drawn aside by a weapon.
        return { x: entity.x, y: foot + Math.min(height * RING_BELOW_FOOT, MAX_BELOW_FOOT) - height / 2, width, height }
    }

    destroy(): void {
        this.rings.destroy()
    }
}
