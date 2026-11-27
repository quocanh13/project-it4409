import * as Phaser from "phaser"
import { Building } from "./Building"
import { CAVE_SPRITESHEET } from "../../configs/spritesheets/buildings"
import { CAVE_ANIMATION } from "../../configs/animations/buildings"
import { CAVE_PROPERTIES } from "../../configs/properties/building"
import { CAVE_HP_BAR } from "../../ui/hp_bar/config/buildings"
import { SpritesheetConfig } from "../../types/configs"
import { UnitType } from "../../types/units"
import { Bear } from "../units/animals/Bear"
import { Lizard } from "../units/animals/Lizard"
import { Snake } from "../units/animals/Snake"
import { Spider } from "../units/animals/Spider"
import { Turtle } from "../units/animals/Turtle"
import { Unit } from "../units/Unit"
import { randomInt } from "../../utils/random"

export class Cave extends Building {
    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number, factionId: number) {
        super(scene, x, y, altitudeLevel, factionId)
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return CAVE_SPRITESHEET
    }
    getHeight(): number {
        return CAVE_SPRITESHEET.size.height * CAVE_SPRITESHEET.scale
    }
    getWidth(): number {
        return CAVE_SPRITESHEET.size.width * CAVE_SPRITESHEET.scale
    }
    getMaxHp(): number {
        return CAVE_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return CAVE_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return CAVE_HP_BAR
    }

    playIdle(){
        this.play(CAVE_ANIMATION.key, true)
    }

    update(): void {

    }
    spawnUnit(unitType: UnitType): Unit {
        let unit: Unit
        if(unitType == "BEAR")
            unit = new Bear(this.scene, this.x, this.y, 0, this.factionId)
        else if(unitType == "SNAKE")
            unit = new Snake(this.scene, this.x, this.y, 0, this.factionId)
        else if(unitType == "SPIDER")
            unit = new Spider(this.scene, this.x, this.y, 0, this.factionId)
        else if(unitType == "TURTLE")
            unit = new Turtle(this.scene, this.x, this.y, 0, this.factionId)
        else if(unitType == "LIZARD")
            unit = new Lizard(this.scene, this.x, this.y, 0, this.factionId)
        else throw new Error("Invalid Unit Type")
        const random = randomInt(-1, 1)
        unit.changeToMoveSate(this.x + this.body!.halfWidth/2*random, this.y + this.body!.halfHeight)
        return unit
    }
}
