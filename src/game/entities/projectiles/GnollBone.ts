import * as Phaser from 'phaser';
import { GNOLL_BONE_SPRITESHEET } from "../../configs/spritesheets/projectiles/gnoll_bone";
import { GNOLL_BONE_ANIMATION } from "../../configs/animations/projectiles/gnoll_bone";
import { Projectile } from './Projectile';
import { Unit } from '../units/Unit';
import { SpritesheetConfig } from '../../types/configs';
import { Entity } from '../Entity';
import { GnollBoneFlyingState } from './states/GnollBoneState';
import { Building } from '../buildings/Building';

export class GnollBone extends Projectile{
    private collidedTargets: Entity[] = []

    constructor(
        scene: Phaser.Scene,
        shooter: Unit,
        factionId: number
    ) {
        const spritesheet = GNOLL_BONE_SPRITESHEET
        super(scene, shooter, shooter.x, shooter.y, factionId, spritesheet.key);

        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return GNOLL_BONE_SPRITESHEET
    }

    playIdle(): void {
        this.stop()
        this.setTexture(GNOLL_BONE_SPRITESHEET.key)
    }

    playFlying(): void {
        this.play(GNOLL_BONE_ANIMATION.key)
    }
    resetCollidedTargets(){
        this.collidedTargets = []
    }
    onCollide(target: Entity): void {
        if(!(target instanceof Unit) && !(target instanceof Building)) return
        if(this.factionId == target.factionId) return
        for(const collidedTarget of this.collidedTargets)
            if(collidedTarget == target) return
        this.collidedTargets.push(target)
        target.takeDamage(this.shooter)
    }
    changeToFlyingState(x: number, y: number, v: number, maxDistance: number): void {
        const flyingState = new GnollBoneFlyingState(this, x, y, v, maxDistance)
        this.changeState(flyingState)
    }
}
