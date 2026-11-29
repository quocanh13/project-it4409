import { FOG } from "../../configs/game"
import * as Phaser from "phaser"
import { Building } from "./Building"
import {
    PIRATE_TOWER_GROUND_SPRITESHEET,
    PIRATE_TOWER_WATER_SPRITESHEET
} from "../../configs/spritesheets/buildings"
import { PIRATE_TOWER_WATER_ANIMATION } from "../../configs/animations/buildings"
import { PIRATE_TOWER_PROPERTIES } from "../../configs/properties/building"
import { PIRATE_TOWER_HP_BAR } from "../../ui/hp_bar/config/buildings"
import { SpritesheetConfig } from "../../types/configs"
import { UnitType } from "../../types/units"
import { DEPTH } from "../../configs/game"

export class PirateTower extends Building {
    private water!: Phaser.GameObjects.Sprite

    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number, factionId: number) {
        super(scene, x, y, altitudeLevel, factionId)
        this.init()
    }

    getSightRange(): number {
        return FOG.SIGHT.TOWER
    }
    getDefaultSpritesheet(): SpritesheetConfig {
        return PIRATE_TOWER_GROUND_SPRITESHEET
    }
    getHeight(): number {
        return PIRATE_TOWER_GROUND_SPRITESHEET.size.height * PIRATE_TOWER_GROUND_SPRITESHEET.scale
    }
    getWidth(): number {
        return PIRATE_TOWER_GROUND_SPRITESHEET.size.width * PIRATE_TOWER_GROUND_SPRITESHEET.scale
    }
    getMaxHp(): number {
        return PIRATE_TOWER_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return PIRATE_TOWER_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return PIRATE_TOWER_HP_BAR
    }
    playIdle(): void {
        this.stop()
        this.setTexture(PIRATE_TOWER_GROUND_SPRITESHEET.key)

        this.water = this.scene.add.sprite(
            this.x,
            this.y,
            PIRATE_TOWER_WATER_SPRITESHEET.key
        )
        this.water.setScale(PIRATE_TOWER_WATER_SPRITESHEET.scale)
        this.water.setDepth(DEPTH.BULDING)
        this.water.play(PIRATE_TOWER_WATER_ANIMATION.key)
    }
    update(): void {}
    spawnUnit(_unitType: UnitType): void {}
    destroy(fromScene?: boolean): void {
        this.water?.destroy()
        super.destroy(fromScene)
    }
}
