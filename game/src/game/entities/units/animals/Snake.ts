import * as Phaser from 'phaser';
import { SNAKE_SPRITESHEETS } from '../../../configs/spritesheets/units/animals/snake';
import { SNAKE_ANIMATIONS } from '../../../configs/animations/units/snake';
import { SNAKE_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { SNAKE_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Snake extends MeleeUnit {
    protected hp = SNAKE_PROPERTIES.MAX_HP
    formationTier = SNAKE_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "SNAKE" as const }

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
        return SNAKE_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return SNAKE_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return SNAKE_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return SNAKE_SPRITESHEETS.IDLE.size.height * SNAKE_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return SNAKE_SPRITESHEETS.IDLE.size.width * SNAKE_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return SNAKE_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return SNAKE_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return SNAKE_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(SNAKE_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(SNAKE_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(SNAKE_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return SNAKE_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return SNAKE_HP_BAR.topDistanceRatio
    }
}
