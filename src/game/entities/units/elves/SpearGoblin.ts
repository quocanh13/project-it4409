import * as Phaser from 'phaser'
import {
    PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS,
    SPEAR_GOBLIN_SPRITESHEETS,
    SpearGoblinVariant
} from '../../../configs/spritesheets/units/elves/spear_goblin'
import {
    PIG_RIDER_SPEAR_GOBLIN_ANIMATIONS,
    SPEAR_GOBLIN_ANIMATIONS
} from '../../../configs/animations/units/elves/spear_goblin'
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
        factionId: number,
        private variant: SpearGoblinVariant = "NORMAL"
    ) {
        super(scene, x, y, altitudeLevel, factionId)
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return this.variant === "PIG_RIDER"
            ? PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS.IDLE
            : SPEAR_GOBLIN_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return SPEAR_GOBLIN_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return SPEAR_GOBLIN_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return this.getDefaultSpritesheet().size.height * this.getDefaultSpritesheet().scale
    }
    getWidth(): number {
        return this.getDefaultSpritesheet().size.width * this.getDefaultSpritesheet().scale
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
        if(this.variant === "PIG_RIDER") {
            this.play(PIG_RIDER_SPEAR_GOBLIN_ANIMATIONS.IDLE.key, true)
        } else {
            this.play(SPEAR_GOBLIN_ANIMATIONS.IDLE.key, true)
        }
    }
    playMove(): void {
        if(this.variant === "PIG_RIDER") {
            this.play(PIG_RIDER_SPEAR_GOBLIN_ANIMATIONS.RUN.key, true)
        } else {
            this.play(SPEAR_GOBLIN_ANIMATIONS.RUN.key, true)
        }
    }
    playUseAbility(): void {
        if(this.variant === "PIG_RIDER") {
            this.play(PIG_RIDER_SPEAR_GOBLIN_ANIMATIONS.ATTACK.key, true)
            return
        }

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
