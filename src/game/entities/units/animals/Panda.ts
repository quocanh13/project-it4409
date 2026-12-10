import * as Phaser from 'phaser';
import { PANDA_SPRITESHEETS } from '../../../configs/spritesheets/units/animals/panda';
import { PANDA_ANIMATIONS } from '../../../configs/animations/units/panda';
import { PANDA_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { PANDA_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Panda extends MeleeUnit {
    protected hp = PANDA_PROPERTIES.MAX_HP
    formationTier = PANDA_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "PANDA" as const }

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
        return PANDA_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return PANDA_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return PANDA_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return PANDA_SPRITESHEETS.IDLE.size.height * PANDA_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return PANDA_SPRITESHEETS.IDLE.size.width * PANDA_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return PANDA_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return PANDA_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return PANDA_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(PANDA_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(PANDA_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(PANDA_ANIMATIONS.ATTACK.key, true)
    }
    guard(){
        this.play(PANDA_ANIMATIONS.GUARD.key, true)
    }
    protected getHpBarScale() {
        return PANDA_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return PANDA_HP_BAR.topDistanceRatio
    }
}
