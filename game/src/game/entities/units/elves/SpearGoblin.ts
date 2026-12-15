import * as Phaser from 'phaser'
import { SPEAR_GOBLIN_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/spear_goblin'
import { SPEAR_GOBLIN_ANIMATIONS } from '../../../configs/animations/units/elves/spear_goblin'
import { SPEAR_GOBLIN_PROPERTIES } from '../../../configs/properties/units'
import { SPEAR_GOBLIN_HP_BAR } from '../../../ui/hp_bar/config/units'
import { SpritesheetConfig } from '../../../types/configs'
import { MeleeUnit } from '../MeleeUnit';

export class SpearGoblin extends MeleeUnit {
    protected hp = SPEAR_GOBLIN_PROPERTIES.MAX_HP
    formationTier = SPEAR_GOBLIN_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "SPEAR_GOBLIN" as const }
    private attackVariant: "FAST" | "STRONG" = "FAST"

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number
    ) {
        super(scene, x, y, altitudeLevel, factionId)
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return SPEAR_GOBLIN_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return SPEAR_GOBLIN_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return SPEAR_GOBLIN_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return SPEAR_GOBLIN_SPRITESHEETS.IDLE.size.height * SPEAR_GOBLIN_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return SPEAR_GOBLIN_SPRITESHEETS.IDLE.size.width * SPEAR_GOBLIN_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return SPEAR_GOBLIN_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return SPEAR_GOBLIN_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return SPEAR_GOBLIN_PROPERTIES.ATTACK_DELAY
    }
    playIdle(): void {
        this.play(SPEAR_GOBLIN_ANIMATIONS.IDLE.key, true)
    }
    playMove(): void {
        this.play(SPEAR_GOBLIN_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(): void {
        if(this.attackVariant === "FAST") {
            this.attackVariant = "STRONG"
            this.play(SPEAR_GOBLIN_ANIMATIONS.ATTACK_FAST.key, true)
        } else {
            this.attackVariant = "FAST"
            this.play(SPEAR_GOBLIN_ANIMATIONS.ATTACK_STRONG.key, true)
        }
    }
    protected getHpBarScale() {
        return SPEAR_GOBLIN_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return SPEAR_GOBLIN_HP_BAR.topDistanceRatio
    }
}
