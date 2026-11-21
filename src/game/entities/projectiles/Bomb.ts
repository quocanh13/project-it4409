import * as Phaser from 'phaser';
import { BOMB_SPINNING_SPRITESHEET } from "../../configs/spritesheets/projectiles/bomb";
import { BOMB_FUSELIT_ANIMATION, BOMB_SPINNING_ANIMATION } from "../../configs/animations/projectiles/bomb";
import { Projectile } from './Projectile';
import { Unit } from '../units/Unit';
import { SpritesheetConfig } from '../../types/configs';
import { Entity } from '../Entity';

export class Bomb extends Projectile{
    static ACCELERATION_Y = 400
    private targetX!: number
    private targetY!: number
    private destroyed = false

    constructor(
        scene: Phaser.Scene,
        shooter: Unit,
        targetX: number,
        targetY: number,
        v: number,
        alpha: number,
        factionId: number,
        target: Entity | undefined = undefined
    ) {
        const spritesheet = BOMB_SPINNING_SPRITESHEET
        super(scene, shooter, shooter.x, shooter.y, factionId, target, spritesheet.key);

        this.init()

        this.targetX = targetX
        this.targetY = targetY
        this.setAccelerationY(Bomb.ACCELERATION_Y)
        this.setVelocity(Math.cos(alpha)*v, Math.sin(alpha)*v)
        this.play(BOMB_SPINNING_ANIMATION.key)
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return BOMB_SPINNING_SPRITESHEET
    }

    update(): void {
        if(this.destroyed) return
        if(Math.abs(this.x - this.targetX) <= 4 && Math.abs(this.y - this.targetY) <= 4){
            this.setVelocity(0, 0)
            this.setAccelerationY(0)
            this.play(BOMB_FUSELIT_ANIMATION.key)
            this.scene.time.delayedCall(1000, () => {
                this.destroy();
            });
            this.destroyed = true
        }
    }
}
