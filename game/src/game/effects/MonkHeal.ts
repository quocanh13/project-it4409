import * as Phaser from "phaser"
import { HEAL_SPRITESHEET } from "../configs/spritesheets/effects/heal"
import { HEAL_ANIMATION } from "../configs/animations/effects/heal"
import { DEPTH } from "../configs/game"
import type { Unit } from "../entities/units/Unit"

export const MONK_HEAL_SIZE_RATIO = 2
const MONK_HEAL_IMPACT_FRAME = 5

export class MonkHeal extends Phaser.GameObjects.Sprite{
    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        targetWidth: number,
        targetHeight: number,
        target: Unit,
        healAmount: number,
        onHealingApplied?: (targetFullyHealed: boolean) => void
    ){
        super(scene, x, y, HEAL_SPRITESHEET.key)
        scene.add.existing(this)

        this.setDepth(DEPTH.EFFECT)
        this.setDisplaySize(
            targetWidth*MONK_HEAL_SIZE_RATIO,
            targetHeight*MONK_HEAL_SIZE_RATIO
        )
        const applyHealingOnImpact = (
            _animation: Phaser.Animations.Animation,
            frame: Phaser.Animations.AnimationFrame
        ) => {
            if(frame.index !== MONK_HEAL_IMPACT_FRAME) return
            this.off(Phaser.Animations.Events.ANIMATION_UPDATE, applyHealingOnImpact)
            const targetFullyHealed = target.active && target.takeHealing(healAmount)
            onHealingApplied?.(targetFullyHealed)
        }
        this.on(Phaser.Animations.Events.ANIMATION_UPDATE, applyHealingOnImpact)
        this.play(HEAL_ANIMATION.key)
        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            this.off(Phaser.Animations.Events.ANIMATION_UPDATE, applyHealingOnImpact)
            this.destroy()
        })
    }
}
