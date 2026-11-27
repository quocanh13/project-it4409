import * as Phaser from "phaser"
import { Building } from "./Building"
import { GOBLIN_HUT_SPRITESHEET } from "../../configs/spritesheets/buildings"
import { GOBLIN_HUT_ANIMATION } from "../../configs/animations/buildings"
import { GOBLIN_HUT_PROPERTIES } from "../../configs/properties/building"
import { GOBLIN_HUT_HP_BAR } from "../../ui/hp_bar/config/buildings"
import { SpritesheetConfig } from "../../types/configs"
import { UnitType } from "../../types/units"
import { SpearGoblin } from "../units/elves/SpearGoblin"
import { TorchGoblin } from "../units/elves/TorchGoblin"
import { Unit } from "../units/Unit"
import { randomInt } from "../../utils/random"

export class GoblinHut extends Building {
    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number, factionId: number) {
        super(scene, x, y, altitudeLevel, factionId)
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return GOBLIN_HUT_SPRITESHEET
    }
    getHeight(): number {
        return GOBLIN_HUT_SPRITESHEET.size.height * GOBLIN_HUT_SPRITESHEET.scale
    }
    getWidth(): number {
        return GOBLIN_HUT_SPRITESHEET.size.width * GOBLIN_HUT_SPRITESHEET.scale
    }
    getMaxHp(): number {
        return GOBLIN_HUT_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return GOBLIN_HUT_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return GOBLIN_HUT_HP_BAR
    }
    playIdle(): void {
        this.play(GOBLIN_HUT_ANIMATION.key, true)
    }
    update(): void {}
    spawnUnit(unitType: UnitType): Unit {
        let unit: Unit
        if(unitType === "SPEAR_GOBLIN")
            unit = new SpearGoblin(this.scene, this.x, this.y, 0, this.factionId)
        else if(unitType === "TORCH_GOBLIN")
            unit = new TorchGoblin(this.scene, this.x, this.y, 0, this.factionId)
        else throw new Error("Invalid Unit Type")
        const random = randomInt(-1, 1)
        unit.changeToMoveSate(this.x + this.body!.halfWidth/2*random, this.y + this.body!.halfHeight)
        return unit
    }
}
