import * as Phaser from 'phaser';
import { BAT_SPRITESHEETS } from '../../../configs/spritesheets/units/enemies/bat';
import { BAT_ANIMATIONS } from '../../../configs/animations/units/bat';
import { BAT_PROPERTIES } from '../../../configs/properties/units';
import { FlyingUnit } from '../FlyingUnit';
import { BAT_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Bat extends FlyingUnit {
    protected hp = BAT_PROPERTIES.MAX_HP
    formationTier = BAT_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "BAT" as const }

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
        return BAT_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return BAT_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return BAT_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return BAT_SPRITESHEETS.IDLE.size.height * BAT_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return BAT_SPRITESHEETS.IDLE.size.width * BAT_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return BAT_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return BAT_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return BAT_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(BAT_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(BAT_ANIMATIONS.FLY.key, true)
    }
    playUseAbility(){
        this.play(BAT_ANIMATIONS.ATTACK.key, true)
    }
    getHpBarScale() {
        return BAT_HP_BAR
    }
    getHpBarTopDistanceRatio(): number {
        return BAT_HP_BAR.topDistanceRatio
    }
}
