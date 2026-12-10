import * as Phaser from 'phaser';
import { TURTLE_SPRITESHEETS } from '../../../configs/spritesheets/units/animals/turtle';
import { TURTLE_ANIMATIONS } from '../../../configs/animations/units/turtle';
import { TURTLE_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { TURTLE_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Turtle extends MeleeUnit {
    protected hp = TURTLE_PROPERTIES.MAX_HP
    formationTier = TURTLE_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "TURTLE" as const }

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
        return TURTLE_SPRITESHEETS.IDLE
    }

    guardIn(){
        this.play(TURTLE_ANIMATIONS.GUARD_IN.key, true)
    }

    guardOut(){
        this.play(TURTLE_ANIMATIONS.GUARD_OUT.key, true)
    }

    getDamage(): number {
        return TURTLE_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return TURTLE_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return TURTLE_SPRITESHEETS.IDLE.size.height * TURTLE_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return TURTLE_SPRITESHEETS.IDLE.size.width * TURTLE_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return TURTLE_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return TURTLE_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return TURTLE_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(TURTLE_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(TURTLE_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(TURTLE_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return TURTLE_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return TURTLE_HP_BAR.topDistanceRatio
    }
}
