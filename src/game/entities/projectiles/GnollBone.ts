import * as Phaser from 'phaser';
import { GNOLL_BONE_SPRITESHEET } from "../../configs/spritesheets/projectiles/gnoll_bone";
import { GNOLL_BONE_ANIMATION } from "../../configs/animations/projectiles/gnoll_bone";
import { GNOLL_PROPERTIES } from "../../configs/properties/units";
import { Projectile } from './Projectile';
import { Unit } from '../units/Unit';
import { SpritesheetConfig } from '../../types/configs';
import { Entity } from '../Entity';

export class GnollBone extends Projectile{
    private targetX: number
    private destroyed = false

    constructor(
        scene: Phaser.Scene,
        shooter: Unit,
        target: Entity,
        factionId: number
    ) {
        const spritesheet = GNOLL_BONE_SPRITESHEET
        super(scene, shooter, shooter.x, shooter.y, factionId, target, spritesheet.key);

        this.init()

        this.targetX = target.x
        const distance = Math.abs(target.x - shooter.x)
        const direction = target.x >= shooter.x ? 1 : -1
        this.play(GNOLL_BONE_ANIMATION.key)
        this.setVelocity(direction*distance/GNOLL_PROPERTIES.BONE_FLYING_DURATION, 0)
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return GNOLL_BONE_SPRITESHEET
    }

    update(): void {
        if(this.destroyed) return
        const vx = this.body?.velocity.x ?? 0
        const reached = vx >= 0 ? this.x >= this.targetX : this.x <= this.targetX
        if(!reached) return

        this.setVelocity(0, 0)
        this.destroyed = true
        this.scene.time.delayedCall(500, () => {
            this.destroy();
        });
    }
}
