import * as Phaser from "phaser"
import { SPELL_HEX_SHAMAN_SPRITESHEETS } from "../configs/spritesheets/units/elves/spell_hex_shaman"
import { SPELL_HEX_SHAMAN_ANIMATIONS } from "../configs/animations/units/elves/spell_hex_shaman"
import { DEPTH } from "../configs/game"
import type { Entity } from "../entities/Entity"
import type { Unit } from "../entities/units/Unit"

const SPELL_HEX_SHAMAN_EXPLOSION_SIZE_RATIO = 2
const SPELL_HEX_SHAMAN_EXPLOSION_IMPACT_FRAME = 5

export class SpellHexShamanExplosion extends Phaser.GameObjects.Sprite {
    constructor(
        scene: Phaser.Scene,
        target: Entity,
        attacker: Unit
    ) {
        super(scene, target.x, target.y, SPELL_HEX_SHAMAN_SPRITESHEETS.EXPLOSION_SPELL.key)
        scene.add.existing(this)

        this.setDepth(DEPTH.EFFECT)
        this.setDisplaySize(
            target.getWidth() * SPELL_HEX_SHAMAN_EXPLOSION_SIZE_RATIO,
            target.getHeight() * SPELL_HEX_SHAMAN_EXPLOSION_SIZE_RATIO
        )
        const applyDamageOnImpact = (
            _animation: Phaser.Animations.Animation,
            frame: Phaser.Animations.AnimationFrame
        ) => {
            if(frame.index !== SPELL_HEX_SHAMAN_EXPLOSION_IMPACT_FRAME) return
            this.off(Phaser.Animations.Events.ANIMATION_UPDATE, applyDamageOnImpact)
            if(target.active) target.takeDamage(attacker)
        }
        this.on(Phaser.Animations.Events.ANIMATION_UPDATE, applyDamageOnImpact)
        this.play(SPELL_HEX_SHAMAN_ANIMATIONS.EXPLOSION_SPELL.key)
        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            this.off(Phaser.Animations.Events.ANIMATION_UPDATE, applyDamageOnImpact)
            this.destroy()
        })
    }
}
