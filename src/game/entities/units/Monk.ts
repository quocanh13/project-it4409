import * as Phaser from 'phaser';
import { MONK_SPRITESHEETS } from '../../configs/spritesheets/units/monk';
import { MONK_ANIMATIONS } from '../../configs/animations/units/monk';
import { MonkColor } from '../../types/units';

export class Monk extends Phaser.Physics.Arcade.Sprite {
    private speed: number = 150
    direction: boolean = false
    color!: MonkColor
    isHealing: boolean = false
    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        color: MonkColor
    ) {
        const spritesheet = MONK_SPRITESHEETS[color].IDLE

        super(scene, x, y, spritesheet.key);
        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.color = color
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
    }

    idle(){
        this.play(MONK_ANIMATIONS[this.color]["IDLE"].key, true)
        this.setVelocityX(0)
        this.setVelocityY(0)
    }

    moveRight(){
        this.direction = false
        this.setFlipX(this.direction)
        this.setVelocityX(this.speed)
        this.play(MONK_ANIMATIONS[this.color]["RUN"].key, true)
    }

    moveLeft(){
        this.direction = true
        this.setFlipX(this.direction)
        this.setVelocityX(-this.speed)
        this.play(MONK_ANIMATIONS[this.color]["RUN"].key, true)
    }

    moveUp(){
        this.setFlipX(this.direction)
        this.setVelocityY(-this.speed)
        this.play(MONK_ANIMATIONS[this.color]["RUN"].key, true)
    }

    moveDown(){
        this.setFlipX(this.direction)
        this.setVelocityY(this.speed)
        this.play(MONK_ANIMATIONS[this.color]["RUN"].key, true)
    }

    heal(){
        this.play(MONK_ANIMATIONS[this.color]["HEAL"].key, true)
        this.isHealing = true
        this.once(
            Phaser.Animations.Events.ANIMATION_COMPLETE,
            ()=>{
                this.isHealing = false
            }
        )
    }
}
