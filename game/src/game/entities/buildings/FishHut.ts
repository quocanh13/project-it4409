import * as Phaser from "phaser"
import { Building } from "./Building"
import { FISH_HUT_SPRITESHEET } from "../../configs/spritesheets/buildings"
import { FISH_HUT_ANIMATION } from "../../configs/animations/buildings"
import { FISH_HUT_PROPERTIES } from "../../configs/properties/building"
import { FISH_HUT_HP_BAR } from "../../ui/hp_bar/config/buildings"
import { SpritesheetConfig } from "../../types/configs"
import { UnitType } from "../../types/units"
import { Unit } from "../units/Unit"
import type { Capacity, GameState } from "../../scenes/GameState"
import { BombFish } from "../units/fishes/BombFish"
import { HarpoonShark } from "../units/fishes/HarpoonShark"
import { PaddleShark } from "../units/fishes/PaddleShark"
import { Boat } from "../Boat"

export class FishHut extends Building {
    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number, factionId: number) {
        super(scene, x, y, altitudeLevel, factionId)
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return FISH_HUT_SPRITESHEET
    }
    getHeight(): number {
        return FISH_HUT_SPRITESHEET.size.height * FISH_HUT_SPRITESHEET.scale
    }
    getWidth(): number {
        return FISH_HUT_SPRITESHEET.size.width * FISH_HUT_SPRITESHEET.scale
    }
    getMaxHp(): number {
        return FISH_HUT_PROPERTIES.MAX_HP
    }
    getCapacity(): number {
        return FISH_HUT_PROPERTIES.CAPACITY
    }
    getQueueLimit(): number {
        return FISH_HUT_PROPERTIES.QUEUE_LIMIT
    }
    getSpawnableUnitTypes(): readonly UnitType[] {
        return FISH_HUT_PROPERTIES.CAN_SPAWN
    }
    getHpBarTopDistanceRatio(): number {
        return FISH_HUT_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return FISH_HUT_HP_BAR
    }
    playIdle(): void {
        this.play(FISH_HUT_ANIMATION.key, true)
    }
    update(): void {}
    spawnUnit(unitType: UnitType): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit {
        return this.trySpawnUnit(unitType, FISH_HUT_PROPERTIES)
    }
    protected createUnit(unitType: UnitType): Unit {
        if(unitType === "BOMB_FISH") return new BombFish(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "HARPOON_SHARK") return new HarpoonShark(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "PADDLE_SHARK") return new PaddleShark(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "BOAT") return new Boat(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        throw new Error("Invalid Unit Type")
    }
    protected getCapacityPool(state: GameState): Capacity {
        return state.fishHutCapacity
    }
}
