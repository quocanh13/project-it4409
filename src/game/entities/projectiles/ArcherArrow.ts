import * as Phaser from 'phaser';
import { ARCHER_ARROW_SPRITESHEET } from "../../configs/spritesheets/projectiles/archer_arrow";
import { Projectile } from './Projectile';
import { Archer } from '../units/soldiers/Archer';
import { SpritesheetConfig } from '../../types/configs';
import { Entity } from '../Entity';

export class ArcherArrow extends Projectile{
    static ACCELERATION_Y = 400
    private targetX!: number
    private targetY!: number
    private destroyed = false

    constructor(
        scene: Phaser.Scene,
        shooter: Archer,
        targetX: number,
        targetY: number,
        v: number,
        alpha: number,
        factionId: number,
        target: Entity | undefined = undefined, texture = ""
    ) {
        const spritesheet = ARCHER_ARROW_SPRITESHEET
        super(scene, shooter, shooter.x, shooter.y, factionId, target, spritesheet.key);

        this.init()

        this.shooter = shooter
        this.targetX = targetX
        this.targetY = targetY
        this.setAccelerationY(ArcherArrow.ACCELERATION_Y)
        this.setVelocity(Math.cos(alpha)*v, Math.sin(alpha)*v)
    }
    
    getDefaultSpritesheet(): SpritesheetConfig {
        return ARCHER_ARROW_SPRITESHEET
    }

    update(): void {
        if(this.destroyed) return
        if(Math.abs(this.x - this.targetX) <= 4 && Math.abs(this.y - this.targetY) <= 4){
            this.setVelocity(0, 0)
            this.setAccelerationY(0)
            this.scene.time.delayedCall(1000, () => {
                this.destroy();
            });
            this.destroyed = true
        } else {
            const angle = Math.atan2(this.body?.velocity.y!, this.body?.velocity.x!)
            this.setRotation(angle);
        }
    }
}