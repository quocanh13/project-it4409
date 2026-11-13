import * as Phaser from 'phaser';
import { ARCHER_ARROW_SPRITESHEET } from "../../configs/spritesheets/projectiles/archer_arrow";
import { Projectile } from './Projectile';
import { GameScene } from '../../scenes/GameScene';
import { Archer } from '../units/Archer';

export class ArcherArrow extends Projectile{
    static ACCELERATION_Y = 400
    private targetX!: number
    private targetY!: number
    private destroyed = false
    public shooter!: Archer

    constructor(
        scene: Phaser.Scene,
        shooter: Archer,
        targetX: number,
        targetY: number,
        v: number,
        alpha: number
    ) {
        const spritesheet = ARCHER_ARROW_SPRITESHEET
        super(scene, shooter.x, shooter.y, spritesheet.key);

        this.scene.add.existing(this)
        this.scene.physics.add.existing(this)
        const gameScene = this.scene as GameScene
        gameScene.projectiles.add(this)

        this.shooter = shooter
        this.targetX = targetX
        this.targetY = targetY
        this.setAccelerationY(ArcherArrow.ACCELERATION_Y)
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setVelocity(Math.cos(alpha)*v, Math.sin(alpha)*v)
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