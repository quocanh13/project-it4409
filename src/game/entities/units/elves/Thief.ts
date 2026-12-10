import * as Phaser from 'phaser';
import { THIEF_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/thief';
import { THIEF_ANIMATIONS } from '../../../configs/animations/units/thief';
import { THIEF_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { THIEF_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Thief extends MeleeUnit {
    protected hp = THIEF_PROPERTIES.MAX_HP
    formationTier = THIEF_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "THIEF" as const }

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
        return THIEF_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return THIEF_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return THIEF_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return THIEF_SPRITESHEETS.IDLE.size.height * THIEF_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return THIEF_SPRITESHEETS.IDLE.size.width * THIEF_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return THIEF_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return THIEF_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return THIEF_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(THIEF_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(THIEF_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(THIEF_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return THIEF_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return THIEF_HP_BAR.topDistanceRatio
    }
}
