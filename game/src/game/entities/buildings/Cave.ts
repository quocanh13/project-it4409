import * as Phaser from "phaser"
import { Building } from "./Building"
import { CAVE_SPRITESHEET } from "../../configs/spritesheets/buildings"
import { CAVE_ANIMATION } from "../../configs/animations/buildings"
import { CAVE_PROPERTIES } from "../../configs/properties/building"
import { CAVE_HP_BAR } from "../../ui/hp_bar/config/buildings"
import { SpritesheetConfig } from "../../types/configs"
import { UnitType } from "../../types/units"
import { Unit } from "../units/Unit"
import type { Capacity, GameState } from "../../scenes/GameState"
import { Bear } from "../units/animals/Bear"
import { Lizard } from "../units/animals/Lizard"
import { Snake } from "../units/animals/Snake"
import { Spider } from "../units/animals/Spider"
import { Turtle } from "../units/animals/Turtle"
import { Panda } from "../units/animals/Panda"
import { Bat } from "../units/enemies/Bat"
import { Bee } from "../units/enemies/Bee"
import { Imp } from "../units/enemies/Imp"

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
    getCapacity(): number {
        return CAVE_PROPERTIES.CAPACITY
    }
    getQueueLimit(): number {
        return CAVE_PROPERTIES.QUEUE_LIMIT
    }
    getSpawnableUnitTypes(): readonly UnitType[] {
        return CAVE_PROPERTIES.CAN_SPAWN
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
    spawnUnit(unitType: UnitType): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit {
        return this.trySpawnUnit(unitType, CAVE_PROPERTIES)
    }
    protected createUnit(unitType: UnitType): Unit {
        if(unitType === "BEAR") return new Bear(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "LIZARD") return new Lizard(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "SNAKE") return new Snake(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "SPIDER") return new Spider(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "TURTLE") return new Turtle(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "PANDA") return new Panda(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "BAT") return new Bat(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "BEE") return new Bee(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "IMP") return new Imp(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        throw new Error("Invalid Unit Type")
    }
    protected getCapacityPool(state: GameState): Capacity {
        return state.caveCapacity
    }
}
