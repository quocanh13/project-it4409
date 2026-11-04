import * as Phaser from 'phaser';
import { LANCER_SPRITESHEETS } from '../../configs/spritesheets/units/lancer';
import { LANCER_ANIMATIONS } from '../../configs/animations/units/lancer';
import { LancerAction, LancerColor, LancerDirection } from '../../types/units';

export class Lancer extends Phaser.Physics.Arcade.Sprite {
    private speed: number = 150
    direction: boolean = false
    color!: LancerColor
    isAttacking: boolean = false
    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        color: LancerColor
    ) {
        const spritesheet = LANCER_SPRITESHEETS[color].IDLE

        super(scene, x, y, spritesheet.key);
        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.color = color
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
    }

    idle(){
        this.play(LANCER_ANIMATIONS[this.color]["IDLE"].key, true)
        this.setVelocityX(0)
        this.setVelocityY(0)
    }

    moveRight(){
        this.direction = false
        this.setFlipX(this.direction)
        this.setVelocityX(this.speed)
        this.play(LANCER_ANIMATIONS[this.color]["RUN"].key, true)
    }

    moveLeft(){
        this.direction = true
        this.setFlipX(this.direction)
        this.setVelocityX(-this.speed)
        this.play(LANCER_ANIMATIONS[this.color]["RUN"].key, true)
    }

    moveUp(){
        this.setFlipX(this.direction)
        this.setVelocityY(-this.speed)
        this.play(LANCER_ANIMATIONS[this.color]["RUN"].key, true)
    }

    moveDown(){
        this.setFlipX(this.direction)
        this.setVelocityY(this.speed)
        this.play(LANCER_ANIMATIONS[this.color]["RUN"].key, true)
    }

    attack(direction: LancerDirection){
        const action = `${direction}_ATTACK` as LancerAction
        this.play(LANCER_ANIMATIONS[this.color][action].key, true)
        this.isAttacking = true
        this.once(
            Phaser.Animations.Events.ANIMATION_COMPLETE,
            ()=>{
                this.isAttacking = false
            }
        )
    }

    defend(direction: LancerDirection){
        const action = `${direction}_DEFENCE` as LancerAction
        this.play(LANCER_ANIMATIONS[this.color][action].key, true)
    }
}
