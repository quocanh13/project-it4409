import * as Phaser from 'phaser';
import { BEAR_SPRITESHEETS } from '../../../configs/spritesheets/units/animals/bear';
import { BEAR_ANIMATIONS } from '../../../configs/animations/units/bear';
import { BEAR_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { BEAR_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Bear extends MeleeUnit {
    protected hp = BEAR_PROPERTIES.MAX_HP
    formationTier = BEAR_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "BEAR" as const }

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
        return BEAR_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return BEAR_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return BEAR_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return BEAR_SPRITESHEETS.IDLE.size.height * BEAR_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return BEAR_SPRITESHEETS.IDLE.size.width * BEAR_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return BEAR_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return BEAR_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return BEAR_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(BEAR_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(BEAR_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(BEAR_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return BEAR_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return BEAR_HP_BAR.topDistanceRatio
    }
}
