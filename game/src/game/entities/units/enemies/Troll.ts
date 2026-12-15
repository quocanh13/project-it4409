import * as Phaser from 'phaser';
import { TROLL_SPRITESHEETS } from '../../../configs/spritesheets/units/enemies/troll';
import { TROLL_ANIMATIONS } from '../../../configs/animations/units/enemies/troll';
import { TROLL_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { TROLL_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Troll extends MeleeUnit {
    protected hp = TROLL_PROPERTIES.MAX_HP
    formationTier = TROLL_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "TROLL" as const }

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
        return TROLL_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return TROLL_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return TROLL_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return TROLL_SPRITESHEETS.IDLE.size.height * TROLL_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return TROLL_SPRITESHEETS.IDLE.size.width * TROLL_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return TROLL_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return TROLL_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return TROLL_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(TROLL_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(TROLL_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(TROLL_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return TROLL_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return TROLL_HP_BAR.topDistanceRatio
    }
}
