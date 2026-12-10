import * as Phaser from 'phaser';
import { IMP_SPRITESHEETS } from '../../../configs/spritesheets/units/enemies/imp';
import { IMP_ANIMATIONS } from '../../../configs/animations/units/imp';
import { IMP_PROPERTIES } from '../../../configs/properties/units';
import { FlyingUnit } from '../FlyingUnit';
import { IMP_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Imp extends FlyingUnit {
    protected hp = IMP_PROPERTIES.MAX_HP
    formationTier = IMP_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "IMP" as const }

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
        return IMP_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return IMP_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return IMP_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return IMP_SPRITESHEETS.IDLE.size.height * IMP_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return IMP_SPRITESHEETS.IDLE.size.width * IMP_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return IMP_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return IMP_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return IMP_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(IMP_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(IMP_ANIMATIONS.FLY.key, true)
    }
    playUseAbility(){
        this.play(IMP_ANIMATIONS.ATTACK.key, true)
    }
    getHpBarScale() {
        return IMP_HP_BAR
    }
    getHpBarTopDistanceRatio(): number {
        return IMP_HP_BAR.topDistanceRatio
    }
}
