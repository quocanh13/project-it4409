import * as Phaser from "phaser"
import { SPELL_HEX_SHAMAN_SPRITESHEETS } from "../configs/spritesheets/units/elves/spell_hex_shaman"
import { SPELL_HEX_SHAMAN_ANIMATIONS } from "../configs/animations/units/elves/spell_hex_shaman"
import { DEPTH } from "../configs/game"

const SPELL_HEX_SHAMAN_EXPLOSION_SIZE_RATIO = 2

export class SpellHexShamanExplosion extends Phaser.GameObjects.Sprite {
    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        targetWidth: number,
        targetHeight: number
    ) {
        super(scene, x, y, SPELL_HEX_SHAMAN_SPRITESHEETS.EXPLOSION_SPELL.key)
        scene.add.existing(this)

        this.setDepth(DEPTH.EFFECT)
        this.setDisplaySize(
            targetWidth * SPELL_HEX_SHAMAN_EXPLOSION_SIZE_RATIO,
            targetHeight * SPELL_HEX_SHAMAN_EXPLOSION_SIZE_RATIO
        )
        this.play(SPELL_HEX_SHAMAN_ANIMATIONS.EXPLOSION_SPELL.key)
        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => this.destroy())
    }
}
