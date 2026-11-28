import * as Phaser from 'phaser';
import { GNOLL_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/gnoll';
import { GNOLL_ANIMATIONS } from '../../../configs/animations/units/gnoll';
import { GNOLL_PROPERTIES } from '../../../configs/properties/units';
import { Entity } from '../../Entity';
import { GNOLL_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { GnollBone } from '../../projectiles/GnollBone';
import { RangedUnit } from '../RangedUnit';

export class Gnoll extends RangedUnit {
    protected hp = GNOLL_PROPERTIES.MAX_HP
    formationTier = GNOLL_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "GNOLL" as const }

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
        return GNOLL_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return GNOLL_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return GNOLL_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return GNOLL_SPRITESHEETS.IDLE.size.height * GNOLL_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return GNOLL_SPRITESHEETS.IDLE.size.width * GNOLL_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return GNOLL_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return GNOLL_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return GNOLL_PROPERTIES.ATTACK_DELAY
    }
    getLaunchFrame(): number {
        return GNOLL_PROPERTIES.PROJECTILE_FRAME
    }
    playIdle(){
        this.play(GNOLL_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(GNOLL_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(GNOLL_ANIMATIONS.ATTACK.key, true)
    }
    hit(){
        this.play(GNOLL_ANIMATIONS.HIT.key, true)
    }
    protected getHpBarScale() {
        return GNOLL_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return GNOLL_HP_BAR.topDistanceRatio
    }

    launchProjectile(target: Entity){
        const bone = new GnollBone(this.scene, this, this.factionId)
        bone.changeToFlyingState(target.x, target.y, 200, this.getUseAbilityRange())
    }
}
