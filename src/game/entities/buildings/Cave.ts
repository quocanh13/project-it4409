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
    spawnUnit(unitType: UnitType): void {
        if(unitType == "BEAR")
            new Bear(this.scene, this.x, this.y, 0, this.factionId)
        if(unitType == "SNAKE")
            new Snake(this.scene, this.x, this.y, 0, this.factionId)
        if(unitType == "SPIDER")
            new Spider(this.scene, this.x, this.y, 0, this.factionId)
        if(unitType == "TURTLE")
            new Turtle(this.scene, this.x, this.y, 0, this.factionId)
        if(unitType == "LIZARD")
            new Lizard(this.scene, this.x, this.y, 0, this.factionId)
    }
}
