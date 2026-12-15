import * as Phaser from 'phaser';
import { SPIDER_SPRITESHEETS } from '../../../configs/spritesheets/units/animals/spider';
import { SPIDER_ANIMATIONS } from '../../../configs/animations/units/spider';
import { SPIDER_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { SPIDER_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Spider extends MeleeUnit {
    protected hp = SPIDER_PROPERTIES.MAX_HP
    formationTier = SPIDER_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "SPIDER" as const }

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
        return SPIDER_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return SPIDER_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return SPIDER_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return SPIDER_SPRITESHEETS.IDLE.size.height * SPIDER_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return SPIDER_SPRITESHEETS.IDLE.size.width * SPIDER_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return SPIDER_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return SPIDER_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return SPIDER_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(SPIDER_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(SPIDER_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(SPIDER_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return SPIDER_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return SPIDER_HP_BAR.topDistanceRatio
    }
}
