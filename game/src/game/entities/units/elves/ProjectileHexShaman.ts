import * as Phaser from 'phaser';
import { PROJECTILE_HEX_SHAMAN_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/projectile_hex_shaman';
import { PROJECTILE_HEX_SHAMAN_ANIMATIONS } from '../../../configs/animations/units/elves/projectile_hex_shaman';
import { PROJECTILE_HEX_SHAMAN_PROPERTIES } from '../../../configs/properties/units';
import { Entity } from '../../Entity';
import { PROJECTILE_HEX_SHAMAN_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { HexShamanProjectile } from '../../projectiles/HexShamanProjectile';
import { RangedUnit } from '../RangedUnit';

export class ProjectileHexShaman extends RangedUnit {
    protected hp = PROJECTILE_HEX_SHAMAN_PROPERTIES.MAX_HP
    formationTier = PROJECTILE_HEX_SHAMAN_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "PROJECTILE_HEX_SHAMAN" as const }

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
        return PROJECTILE_HEX_SHAMAN_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return PROJECTILE_HEX_SHAMAN_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return PROJECTILE_HEX_SHAMAN_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return PROJECTILE_HEX_SHAMAN_SPRITESHEETS.IDLE.size.height * PROJECTILE_HEX_SHAMAN_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return PROJECTILE_HEX_SHAMAN_SPRITESHEETS.IDLE.size.width * PROJECTILE_HEX_SHAMAN_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return PROJECTILE_HEX_SHAMAN_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return PROJECTILE_HEX_SHAMAN_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return PROJECTILE_HEX_SHAMAN_PROPERTIES.ATTACK_DELAY
    }
    getLaunchFrame(): number {
        return PROJECTILE_HEX_SHAMAN_PROPERTIES.PROJECTILE_FRAME
    }
    playIdle(){
        this.play(PROJECTILE_HEX_SHAMAN_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(PROJECTILE_HEX_SHAMAN_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(PROJECTILE_HEX_SHAMAN_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return PROJECTILE_HEX_SHAMAN_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return PROJECTILE_HEX_SHAMAN_HP_BAR.topDistanceRatio
    }

    launchProjectile(target: Entity){
        const projectile = new HexShamanProjectile(this.scene, this, this.factionId)
        projectile.changeToFlyingState(target.x, target.y, 300)
    }
}
