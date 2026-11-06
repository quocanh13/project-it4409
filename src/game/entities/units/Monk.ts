import * as Phaser from 'phaser';
import { MONK_SPRITESHEETS } from '../../configs/spritesheets/units/monk';
import { MONK_ANIMATIONS } from '../../configs/animations/units/monk';
import { MonkColor } from '../../types/units';
import { HEAL_SPRITESHEET } from '../../configs/spritesheets/effects/heal';
import { HEAL_ANIMATION } from '../../configs/animations/effects/heal';
import { WARRIOR_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Units';
import { GameScene } from '../../scenes/GameScene';

export class Monk extends Unit {
    protected hp = WARRIOR_PROPERTIES.MAX_HP
    protected damage = WARRIOR_PROPERTIES.DAMAGE
    protected speed = WARRIOR_PROPERTIES.SPEED
    private color!: MonkColor

    private targetX?: number
    private targetY?: number
    isHealing: boolean = false
    isMoving: boolean = false

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        color: MonkColor
    ) {
        const spritesheet = MONK_SPRITESHEETS[color].IDLE
        super(scene, x, y, spritesheet.key);

        this.color = color

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.units.add(this)

        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(MONK_ANIMATIONS[color].IDLE)
    }

    idle(){
        this.play(MONK_ANIMATIONS[this.color]["IDLE"].key, true)
        this.setVelocityX(0)
        this.setVelocityY(0)
    }

    moveTo(x: number, y: number){
        this.targetX = x
        this.targetY = y
        this.isMoving = true

        if(this.targetX < this.x) this.setFlipX(true)

        this.play(MONK_ANIMATIONS[this.color]["RUN"].key, true)
        this.scene.physics.moveTo(this, x, y, this.speed);
    }

    heal(target: Phaser.Physics.Arcade.Sprite){
        if(this.isHealing) return

        this.play(MONK_ANIMATIONS[this.color]["HEAL"].key, true)
        this.isHealing = true

        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE,
            ()=>{this.isHealing = false}
        )

        const healEffect = this.scene.add.sprite(target.x, target.y, HEAL_SPRITESHEET.key)
        healEffect.play(HEAL_ANIMATION.key)
        healEffect.on(Phaser.Animations.Events.ANIMATION_COMPLETE, ()=>{
            healEffect.destroy()
            this.isHealing = false
        })
    }

    update(){
        if (!this.isMoving) return;

        const distance = Phaser.Math.Distance.Between(
            this.x,
            this.y,
            this.targetX!,
            this.targetY!
        );

        if (distance <= 5) {
            this.setVelocity(0, 0);
            this.isMoving = false;
            this.targetX = undefined
            this.targetY = undefined
            this.idle();
        }
    }

    useAbility(target: Unit): void {
        this.heal(target)
    }
}
