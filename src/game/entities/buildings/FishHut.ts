import * as Phaser from "phaser"
import { Building } from "./Building"
import { FISH_HUT_SPRITESHEET } from "../../configs/spritesheets/buildings"
import { FISH_HUT_ANIMATION } from "../../configs/animations/buildings"
import { FISH_HUT_PROPERTIES } from "../../configs/properties/building"
import { FISH_HUT_HP_BAR } from "../../ui/hp_bar/config/buildings"
import { SpritesheetConfig } from "../../types/configs"
import { UnitType } from "../../types/units"
import { BombFish } from "../units/fishes/BombFish"
import { HarpoonShark } from "../units/fishes/HarpoonShark"
import { PaddleShark } from "../units/fishes/PaddleShark"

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
    spawnUnit(unitType: UnitType): void {
        if(unitType === "BOMB_FISH")
            new BombFish(this.scene, this.x, this.y, 0, this.factionId)
        if(unitType === "HARPOON_SHARK")
            new HarpoonShark(this.scene, this.x, this.y, 0, this.factionId)
        if(unitType === "PADDLE_SHARK")
            new PaddleShark(this.scene, this.x, this.y, 0, this.factionId)
    }
}
