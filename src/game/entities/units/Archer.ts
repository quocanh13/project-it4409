import * as Phaser from 'phaser';
import { ARCHER_SPRITESHEETS } from '../../configs/spritesheets/units/archer';
import { ARCHER_ANIMATIONS } from '../../configs/animations/units/archer';
import { ArcherColor } from '../../types/units';
import { ArcherArrow } from '../projectiles/ArcherArrow';
import { GameScene } from '../../scenes/GameScene';
import { calculateAlphaByTime } from '../../utils/physic';
import { ARCHER_PROPERTIES } from '../../configs/properties/units';

export class Archer extends Phaser.Physics.Arcade.Sprite {
    private speed: number = 150
    direction: boolean = false
    color!: ArcherColor
    isShooting: boolean = false
    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        color: ArcherColor
    ) {
        const spritesheet = ARCHER_SPRITESHEETS[color].IDLE
        super(scene, x, y, spritesheet.key);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.color = color
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
    }

    idle(){
        this.play(ARCHER_ANIMATIONS[this.color]["IDLE"].key, true)
        this.setVelocityX(0)
        this.setVelocityY(0)
    }

    moveRight(){
        this.direction = false
        this.setFlipX(this.direction)
        this.setVelocityX(this.speed)
        this.play(ARCHER_ANIMATIONS[this.color]["RUN"].key, true)
    }

    moveLeft(){
        this.direction = true
        this.setFlipX(this.direction)
        this.setVelocityX(-this.speed)
        this.play(ARCHER_ANIMATIONS[this.color]["RUN"].key, true)
    }

    moveUp(){
        this.setFlipX(this.direction)
        this.setVelocityY(-this.speed)
        this.play(ARCHER_ANIMATIONS[this.color]["RUN"].key, true)
    }

    moveDown(){
        this.setFlipX(this.direction)
        this.setVelocityY(this.speed)
        this.play(ARCHER_ANIMATIONS[this.color]["RUN"].key, true)
    }

    shoot(target: Phaser.Physics.Arcade.Sprite){
        this.play(ARCHER_ANIMATIONS[this.color]["SHOOT"].key, true)
        this.isShooting = true

        const shootArrow = (
            _animation: Phaser.Animations.Animation,
            frame: Phaser.Animations.AnimationFrame
        ) => {
            const targetX = target.body!.x + target.body!.width / 2
            const targetY = target.body!.y + target.body!.height / 2
            if(targetX < this.x){
                this.setFlipX(true)
            } else if(targetX > this.x + this.body!.width) {
                this.setFlipX(false)
            }

            const a = calculateAlphaByTime(this.x, this.y, targetX , targetY, ArcherArrow.ACCELERATION_Y, ARCHER_PROPERTIES.arrowTime)
            if(a == null)
                throw new Error("calculateAlphaByTime return null")

            if (frame.index === 6) {
                new ArcherArrow(this.scene, this.x, this.y, targetX, targetY, a.v, a.alpha);
                this.off(Phaser.Animations.Events.ANIMATION_UPDATE, shootArrow);
            }
        };

        this.on(Phaser.Animations.Events.ANIMATION_UPDATE, shootArrow);
        this.once( Phaser.Animations.Events.ANIMATION_COMPLETE, ()=>{
            this.isShooting = false
            this.shoot(target)
        })
    }
}
