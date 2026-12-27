import * as Phaser from "phaser"
import { Building } from "../entities/buildings/Building"
import { getOpaqueBounds } from "../entities/opaqueBounds"
import { FlyingUnit } from "../entities/units/FlyingUnit"
import { Unit } from "../entities/units/Unit"
import type { GameScene } from "../scenes/GameScene"

const FADED = 0.4
const FADE_TIME = 180

/** Reveals ground units that would otherwise disappear under a building's sprite. */
export class BuildingFade {
    private faded = new Set<Building>()

    constructor(private scene: GameScene) {}

    /** `isOn`: without it no building fades, and those that did turn solid again. */
    update(delta: number, isOn: boolean): void {
        const units: Unit[] = []
        const buildings: Building[] = []
        for (const faction of isOn ? this.scene.gamePhysics.factions : []) {
            if (!faction) continue
            for (const object of faction.units.getChildren()) {
                const unit = object as Unit
                if (unit.active && !(unit instanceof FlyingUnit)) units.push(unit)
            }
            for (const object of faction.buildings.getChildren()) {
                const building = object as Building
                if (building.active) buildings.push(building)
            }
        }

        const visibleUnits = units.map(unit => ({ unit, bounds: this.opaqueBounds(unit) }))
        const hiding = new Set<Building>()
        for (const building of buildings) {
            const bounds = this.opaqueBounds(building)
            for (const { unit, bounds: unitBounds } of visibleUnits) {
                if (unit.depth >= building.depth) continue
                if (this.overlap(bounds, unitBounds)) {
                    hiding.add(building)
                    break
                }
            }
        }
        for (const building of hiding) this.faded.add(building)
        const step = (1 - FADED) * delta / FADE_TIME
        for (const building of this.faded) {
            if (!building.active) {
                this.faded.delete(building)
                continue
            }
            const target = hiding.has(building) ? FADED : 1
            const alpha = target < building.alpha
                ? Math.max(target, building.alpha - step)
                : Math.min(target, building.alpha + step)
            building.setAlpha(alpha)
            if (alpha === 1) this.faded.delete(building)
        }
    }

    private opaqueBounds(entity: Building | Unit): Phaser.Geom.Rectangle {
        const art = getOpaqueBounds(entity.scene, entity.texture.key, entity.frame.name)
        const scaleX = entity.scaleX
        const scaleY = entity.scaleY
        const left = entity.x - entity.displayWidth * entity.originX
            + (entity.flipX ? entity.frame.cutWidth - art.right : art.left) * scaleX
        const top = entity.y - entity.displayHeight * entity.originY + art.top * scaleY
        return new Phaser.Geom.Rectangle(left, top,
            (art.right - art.left) * scaleX, (art.bottom - art.top) * scaleY)
    }

    private overlap(a: Phaser.Geom.Rectangle, b: Phaser.Geom.Rectangle): boolean {
        return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
    }
}
