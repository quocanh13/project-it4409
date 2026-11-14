import * as Phaser from "phaser"
import { Building } from "../buildings/Building"
import { CAVE_SPRITESHEET } from "../../configs/spritesheets/enemies/cave"
import { CAVE_ANIMATION } from "../../configs/animations/enemies/cave"
import { CAVE_PROPERTIES } from "../../configs/properties/enemies"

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

    update(): void {

    }
}
