import * as Phaser from "phaser"
import { Building } from "./Building"
import { GOBLIN_HUT_SPRITESHEET } from "../../configs/spritesheets/buildings"
import { GOBLIN_HUT_ANIMATION } from "../../configs/animations/buildings"
import { GOBLIN_HUT_PROPERTIES } from "../../configs/properties/building"
import { GOBLIN_HUT_HP_BAR } from "../../ui/hp_bar/config/buildings"
import { SpritesheetConfig } from "../../types/configs"
import { UnitType } from "../../types/units"
import { Unit } from "../units/Unit"
import type { Capacity, GameState } from "../../scenes/GameState"
import { SpearGoblin } from "../units/elves/SpearGoblin"
import { PigSpearGoblin } from "../units/elves/PigSpearGoblin"
import { TorchGoblin } from "../units/elves/TorchGoblin"
import { Troll } from "../units/enemies/Troll"
import { Skull } from "../units/elves/Skull"

export class GoblinHut extends Building {
    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number, factionId: number) {
        super(scene, x, y, altitudeLevel, factionId)
        this.init()
    }

    protected getConstructionSprite() {
        return "TOWER" as const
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
    getCapacity(): number {
        return GOBLIN_HUT_PROPERTIES.CAPACITY
    }
    getQueueLimit(): number {
        return GOBLIN_HUT_PROPERTIES.QUEUE_LIMIT
    }
    getSpawnableUnitTypes(): readonly UnitType[] {
        return GOBLIN_HUT_PROPERTIES.CAN_SPAWN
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
    spawnUnit(unitType: UnitType): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit {
        return this.trySpawnUnit(unitType, GOBLIN_HUT_PROPERTIES)
    }
    protected createUnit(unitType: UnitType): Unit {
        if(unitType === "SPEAR_GOBLIN") return new SpearGoblin(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "PIG_SPEAR_GOBLIN") return new PigSpearGoblin(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "TORCH_GOBLIN") return new TorchGoblin(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "TROLL") return new Troll(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "SKULL") return new Skull(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        throw new Error("Invalid Unit Type")
    }
    protected getCapacityPool(state: GameState): Capacity {
        return state.goblinHutCapacity
    }
}
