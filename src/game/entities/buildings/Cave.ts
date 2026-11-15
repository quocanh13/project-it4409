import * as Phaser from "phaser"
import { Building } from "./Building"
import { CAVE_SPRITESHEET } from "../../configs/spritesheets/buildings"
import { CAVE_ANIMATION } from "../../configs/animations/buildings"
import { CAVE_PROPERTIES } from "../../configs/properties/building"
import { CAVE_HP_BAR } from "../../ui/hp_bar/config/buildings"

export class Cave extends Building {
    constructor(scene: Phaser.Scene, x: number, y: number) {
        super(scene, x, y, CAVE_SPRITESHEET.key)
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setSize(CAVE_SPRITESHEET.size.width, CAVE_SPRITESHEET.size.height)
        this.setScale(CAVE_SPRITESHEET.scale)
        this.play(CAVE_ANIMATION)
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

    update(): void {

    }
}
