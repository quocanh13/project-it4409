import * as Phaser from 'phaser';
import { GNOME_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/gnome';
import { GNOME_ANIMATIONS } from '../../../configs/animations/units/gnome';
import { GNOME_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { GNOME_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Gnome extends MeleeUnit {
    protected hp = GNOME_PROPERTIES.MAX_HP
    formationTier = GNOME_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "GNOME" as const }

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
        return GNOME_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return GNOME_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return GNOME_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return GNOME_SPRITESHEETS.IDLE.size.height * GNOME_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return GNOME_SPRITESHEETS.IDLE.size.width * GNOME_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return GNOME_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return GNOME_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return GNOME_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(GNOME_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(GNOME_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(GNOME_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return GNOME_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return GNOME_HP_BAR.topDistanceRatio
    }
}
