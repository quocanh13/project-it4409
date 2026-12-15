import * as Phaser from "phaser"
import { Building } from "./Building"
import { WOODEN_FENCE_SPRITESHEET } from "../../configs/spritesheets/buildings"
import { WOODEN_FENCE_PROPERTIES } from "../../configs/properties/building"
import { WOODEN_FENCE_HP_BAR } from "../../ui/hp_bar/config/buildings"
import { SpritesheetConfig } from "../../types/configs"
import { UnitType } from "../../types/units"

export class WoodenFence extends Building {
    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number, factionId: number) {
        super(scene, x, y, altitudeLevel, factionId)
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return WOODEN_FENCE_SPRITESHEET
    }
    getHeight(): number {
        return WOODEN_FENCE_SPRITESHEET.size.height * WOODEN_FENCE_SPRITESHEET.scale
    }
    getWidth(): number {
        return WOODEN_FENCE_SPRITESHEET.size.width * WOODEN_FENCE_SPRITESHEET.scale
    }
    getMaxHp(): number {
        return WOODEN_FENCE_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return WOODEN_FENCE_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return WOODEN_FENCE_HP_BAR
    }
    update(): void {}
    spawnUnit(_unitType: UnitType): void {}
}
