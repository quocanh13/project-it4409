import * as Phaser from 'phaser';
import { ARCHER_SPRITESHEETS } from '../../configs/spritesheets/units/archer';
import { ARCHER_ANIMATIONS } from '../../configs/animations/units/archer';
import { ArcherColor } from '../../types/units';
import { ArcherArrow } from '../projectiles/ArcherArrow';
import { GameScene } from '../../scenes/GameScene';
import { calculateAlphaByTime } from '../../utils/physic';
import { ARCHER_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Units';

export class Archer extends Unit {
    protected hp = ARCHER_PROPERTIES.MAX_HP
    protected damage = ARCHER_PROPERTIES.DAMAGE
    protected speed = ARCHER_PROPERTIES.SPEED
    private color!: ArcherColor
    private attckTarget?: Unit

    private targetX?: number
    private targetY?: number
    isAttacking: boolean = false
    isMoving: boolean = false

    private shootArrowCallback?: (
        animation: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
    ) => void;

    private shootCompleteCallback?: (
        animation: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
    ) => void;

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        color: ArcherColor
    ) {
        const spritesheet = ARCHER_SPRITESHEETS[color].IDLE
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
        this.play(ARCHER_ANIMATIONS[color].IDLE)
    }

    idle(){
        this.play(ARCHER_ANIMATIONS[this.color]["IDLE"].key, true)
        this.setVelocityX(0)
        this.setVelocityY(0)
    }

    moveTo(x: number, y: number){
        this.targetX = x
        this.targetY = y
        this.isMoving = true
        this.attckTarget = undefined

        if(this.isAttacking){
            this.isAttacking = false
        }

        if(this.targetX < this.x) this.setFlipX(true)
        else this.setFlipX(false)

        this.play(ARCHER_ANIMATIONS[this.color]["RUN"].key, true)
        if(this.isAttacking)
            this.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback);
        this.scene.physics.moveTo(this, x, y, this.speed);
    }

    shootArrow(target: Unit){
        if(this.attckTarget != target || !this.isAttacking) return
        const targetX = this.attckTarget.body!.x + this.attckTarget.body!.width / 2
        const targetY = this.attckTarget.body!.y + this.attckTarget.body!.height / 2
        const a = calculateAlphaByTime(
            this.x, this.y, targetX, targetY, 
            ArcherArrow.ACCELERATION_Y, ARCHER_PROPERTIES.ARROW_FLYING_DURATION
        )
        if(a == null) throw new Error("calculateAlphaByTime return null")
        new ArcherArrow(this.scene, this.x, this.y, targetX, targetY, a.v, a.alpha);
    }

    shoot(target: Unit){
        if(this.attckTarget != target || !this.isAttacking) return
        this.anims.play(ARCHER_ANIMATIONS[this.color].SHOOT.key, true)
        const targetX = this.attckTarget.body!.x + this.attckTarget.body!.width / 2

        if(targetX < this.body!.x)
            this.setFlipX(true)
        else 
            this.setFlipX(false)

        this.shootArrowCallback = (
            _animation: Phaser.Animations.Animation,
            frame: Phaser.Animations.AnimationFrame
        ) => {
            if(this.attckTarget != target || !this.isAttacking) return

            if(this.shootArrowCallback) this.once(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)

            if(frame.index == 6){
                this.shootArrow(target)
            }
        }

        this.shootCompleteCallback = (
            _animation: Phaser.Animations.Animation,
            _frame: Phaser.Animations.AnimationFrame
        ) => {
            if(this.attckTarget != target || !this.isAttacking) return

            setTimeout(()=>{this.shoot(target)}, ARCHER_PROPERTIES.ATTACK_DELAY)
        }

        this.once(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.shootCompleteCallback)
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
        if(target == this.attckTarget) return
        if(!this.isTargetInRange(target, ARCHER_PROPERTIES.ATTACK_RANGE)) return
        this.isAttacking = true
        this.attckTarget = target
        this.shoot(target)
    }
}
