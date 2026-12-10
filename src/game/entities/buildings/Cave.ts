import * as Phaser from "phaser"
import { Building } from "./Building"
import { CAVE_SPRITESHEET } from "../../configs/spritesheets/buildings"
import { CAVE_ANIMATION } from "../../configs/animations/buildings"
import { CAVE_PROPERTIES } from "../../configs/properties/building"
import { CAVE_HP_BAR } from "../../ui/hp_bar/config/buildings"
import { SpritesheetConfig } from "../../types/configs"
import { UnitType } from "../../types/units"
import { Unit } from "../units/Unit"
import { GameScene } from "../../scenes/GameScene"
import { Bear } from "../units/animals/Bear"
import { Lizard } from "../units/animals/Lizard"
import { Snake } from "../units/animals/Snake"
import { Spider } from "../units/animals/Spider"
import { Turtle } from "../units/animals/Turtle"
import { Panda } from "../units/animals/Panda"

export class Cave extends Building {
    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number, factionId: number) {
        super(scene, x, y, altitudeLevel, factionId)
        ;(scene as GameScene).gameState.caveCapacity.max += this.getCapacity()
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
        throw new Error("Invalid Unit Type")
    }
    protected releaseCapacity(): void {
        const gameState = (this.scene as GameScene).gameState
        gameState.caveCapacity.max -= this.getCapacity()
        gameState.logGameState()
    }
}
