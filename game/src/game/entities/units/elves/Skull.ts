import * as Phaser from 'phaser';
import { SKULL_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/skull';
import { SKULL_ANIMATIONS } from '../../../configs/animations/units/skull';
import { SKULL_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { SKULL_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Skull extends MeleeUnit {
    protected hp = SKULL_PROPERTIES.MAX_HP
    formationTier = SKULL_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "SKULL" as const }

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
        return SKULL_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return SKULL_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return SKULL_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return SKULL_SPRITESHEETS.IDLE.size.height * SKULL_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return SKULL_SPRITESHEETS.IDLE.size.width * SKULL_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return SKULL_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return SKULL_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return SKULL_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(SKULL_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(SKULL_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(SKULL_ANIMATIONS.ATTACK.key, true)
    }
    guard(){
        this.play(SKULL_ANIMATIONS.GUARD.key, true)
    }
    protected getHpBarScale() {
        return SKULL_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return SKULL_HP_BAR.topDistanceRatio
    }
}
