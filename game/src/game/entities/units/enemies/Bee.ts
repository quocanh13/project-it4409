import * as Phaser from 'phaser';
import { BEE_SPRITESHEETS } from '../../../configs/spritesheets/units/enemies/bee';
import { BEE_ANIMATIONS } from '../../../configs/animations/units/bee';
import { BEE_PROPERTIES } from '../../../configs/properties/units';
import { FlyingUnit } from '../FlyingUnit';
import { BEE_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Bee extends FlyingUnit {
    protected hp = BEE_PROPERTIES.MAX_HP
    formationTier = BEE_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "BEE" as const }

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
        return BEE_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return BEE_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return BEE_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return BEE_SPRITESHEETS.IDLE.size.height * BEE_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return BEE_SPRITESHEETS.IDLE.size.width * BEE_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return BEE_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return BEE_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return BEE_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(BEE_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(BEE_ANIMATIONS.FLY.key, true)
    }
    playUseAbility(){
        this.play(BEE_ANIMATIONS.ATTACK.key, true)
    }
    getHpBarScale() {
        return BEE_HP_BAR
    }
    getHpBarTopDistanceRatio(): number {
        return BEE_HP_BAR.topDistanceRatio
    }
}
