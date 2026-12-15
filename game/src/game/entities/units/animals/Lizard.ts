import * as Phaser from 'phaser';
import { LIZARD_SPRITESHEETS } from '../../../configs/spritesheets/units/animals/lizard';
import { LIZARD_ANIMATIONS } from '../../../configs/animations/units/lizard';
import { LIZARD_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { LIZARD_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Lizard extends MeleeUnit {
    protected hp = LIZARD_PROPERTIES.MAX_HP
    formationTier = LIZARD_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "LIZARD" as const }

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number
    ) {
        super(scene, x, y, altitudeLevel, factionId);
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return LIZARD_SPRITESHEETS.IDLE
    }

    hit(){
        this.play(LIZARD_ANIMATIONS.HIT.key, true)
    }

    getDamage(): number {
        return LIZARD_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return LIZARD_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return LIZARD_SPRITESHEETS.IDLE.size.height * LIZARD_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return LIZARD_SPRITESHEETS.IDLE.size.width * LIZARD_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return LIZARD_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return LIZARD_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return LIZARD_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(LIZARD_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(LIZARD_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(LIZARD_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return LIZARD_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return LIZARD_HP_BAR.topDistanceRatio
    }
}
