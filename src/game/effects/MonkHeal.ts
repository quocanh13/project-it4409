import * as Phaser from "phaser"
import { HEAL_SPRITESHEET } from "../configs/spritesheets/effects/heal"
import { HEAL_ANIMATION } from "../configs/animations/effects/heal"
import { DEPTH } from "../configs/game"

export const MONK_HEAL_SIZE_RATIO = 2

export class MonkHeal extends Phaser.GameObjects.Sprite{
    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        targetWidth: number,
        targetHeight: number
    ){
        super(scene, x, y, HEAL_SPRITESHEET.key)
        scene.add.existing(this)

        this.setDepth(DEPTH.EFFECT)
        this.setDisplaySize(
            targetWidth*MONK_HEAL_SIZE_RATIO,
            targetHeight*MONK_HEAL_SIZE_RATIO
        )
        this.play(HEAL_ANIMATION.key)
        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => this.destroy())
    }
}
