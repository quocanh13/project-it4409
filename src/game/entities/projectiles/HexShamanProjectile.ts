import * as Phaser from 'phaser';
import { HEX_SHAMAN_PROJECTILE_SPRITESHEET } from "../../configs/spritesheets/projectiles/hex_shaman_projectile";
import { HEX_SHAMAN_PROJECTILE_ANIMATION } from "../../configs/animations/projectiles/hex_shaman_projectile";
import { Projectile } from './Projectile';
import { Unit } from '../units/Unit';
import { SpritesheetConfig } from '../../types/configs';
import { Entity } from '../Entity';
import { HexShamanProjectileExplosionState, HexShamanProjectileFlyingState } from './states/HexShamanProjectileState';
import { HEX_SHAMAN_PROJECTILE_EXPLOSION_ANIMATION } from '../../configs/animations/projectiles/hex_shaman_projectile_explosion';

export class HexShamanProjectile extends Projectile{
    private collidedTargets: Entity[] = []

    constructor(
        scene: Phaser.Scene,
        shooter: Unit,
        factionId: number
    ) {
        const spritesheet = HEX_SHAMAN_PROJECTILE_SPRITESHEET
        super(scene, shooter, shooter.x, shooter.y, factionId, spritesheet.key);

        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return HEX_SHAMAN_PROJECTILE_SPRITESHEET
    }

    playIdle(): void {
        this.stop()
        this.setTexture(HEX_SHAMAN_PROJECTILE_SPRITESHEET.key)
    }

    playFlying(): void {
        this.play(HEX_SHAMAN_PROJECTILE_ANIMATION.key)
    }
    playExplosion(): void {
        this.play(HEX_SHAMAN_PROJECTILE_EXPLOSION_ANIMATION.key)
    }
    onCollide(target: Entity): void {
        if(!(this.projectileState instanceof HexShamanProjectileExplosionState)) return 
        for(const collidedTarget of this.collidedTargets)
            if(collidedTarget == target) return
        this.collidedTargets.push(target)
        target.takeDamage(this.shooter)
    }
    changeToFlyingState(x: number, y: number, v: number): void {
        const flyingState = new HexShamanProjectileFlyingState(this, x, y, v)
        this.changeState(flyingState)
    }
    changeToExplosionState(){
        const newState = new HexShamanProjectileExplosionState(this)
        this.changeState(newState)
    }
}
