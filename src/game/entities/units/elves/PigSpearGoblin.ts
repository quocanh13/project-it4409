import * as Phaser from 'phaser'
import { PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/spear_goblin'
import { PIG_RIDER_SPEAR_GOBLIN_ANIMATIONS } from '../../../configs/animations/units/elves/spear_goblin'
import { PIG_SPEAR_GOBLIN_PROPERTIES } from '../../../configs/properties/units'
import { PIG_SPEAR_GOBLIN_HP_BAR } from '../../../ui/hp_bar/config/units'
import { SpritesheetConfig } from '../../../types/configs'
import { MeleeUnit } from '../MeleeUnit';

export class PigSpearGoblin extends MeleeUnit {
    protected hp = PIG_SPEAR_GOBLIN_PROPERTIES.MAX_HP
    formationTier = PIG_SPEAR_GOBLIN_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "PIG_SPEAR_GOBLIN" as const }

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
        return PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return PIG_SPEAR_GOBLIN_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return PIG_SPEAR_GOBLIN_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS.IDLE.size.height * PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS.IDLE.size.width * PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return PIG_SPEAR_GOBLIN_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return PIG_SPEAR_GOBLIN_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return PIG_SPEAR_GOBLIN_PROPERTIES.ATTACK_DELAY
    }
    playIdle(): void {
        this.play(PIG_RIDER_SPEAR_GOBLIN_ANIMATIONS.IDLE.key, true)
    }
    playMove(): void {
        this.play(PIG_RIDER_SPEAR_GOBLIN_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(): void {
        this.play(PIG_RIDER_SPEAR_GOBLIN_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return PIG_SPEAR_GOBLIN_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return PIG_SPEAR_GOBLIN_HP_BAR.topDistanceRatio
    }
}
