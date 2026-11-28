import * as Phaser from 'phaser';
import { MINOTAUR_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/minotaur';
import { MINOTAUR_ANIMATIONS } from '../../../configs/animations/units/minotaur';
import { MINOTAUR_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { MINOTAUR_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Minotaur extends MeleeUnit {
    protected hp = MINOTAUR_PROPERTIES.MAX_HP
    formationTier = MINOTAUR_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "MINOTAUR" as const }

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
        return MINOTAUR_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return MINOTAUR_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return MINOTAUR_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return MINOTAUR_SPRITESHEETS.IDLE.size.height * MINOTAUR_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return MINOTAUR_SPRITESHEETS.IDLE.size.width * MINOTAUR_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return MINOTAUR_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return MINOTAUR_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return MINOTAUR_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(MINOTAUR_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(MINOTAUR_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(MINOTAUR_ANIMATIONS.ATTACK.key, true)
    }
    guard(){
        this.play(MINOTAUR_ANIMATIONS.GUARD.key, true)
    }
    protected getHpBarScale() {
        return MINOTAUR_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return MINOTAUR_HP_BAR.topDistanceRatio
    }
}
