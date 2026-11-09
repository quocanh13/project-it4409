import * as Phaser from 'phaser';
import { WARRIOR_SPRITESHEETS } from '../../configs/spritesheets/units/warrior';
import { WarriorColor } from '../../types/units';
import { WARRIOR_ANIMATION } from '../../configs/animations/units/warrior';
import { WARRIOR_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Units';
import { GameScene } from '../../scenes/GameScene';

export class Warrior extends Unit {
    protected hp = WARRIOR_PROPERTIES.MAX_HP;
    protected damage = WARRIOR_PROPERTIES.DAMAGE
    protected speed = WARRIOR_PROPERTIES.SPEED
    private color!: WarriorColor

    private targetX?: number
    private targetY?: number
    private attackTarget?: Unit
    private attackCompleteCallback?: () => void
    private attackTimeout?: ReturnType<typeof setTimeout>
    isAttacking: boolean = false
    isMoving: boolean = false

    constructor(
        scene: Phaser.Scene, 
        x: number, 
        y: number,
        color: WarriorColor
    ) {
        const spritesheet = WARRIOR_SPRITESHEETS[color].IDLE
        super(scene, x, y, spritesheet.key);
        this.color = color

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.units.add(this)

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(WARRIOR_ANIMATION[color].IDLE)
    }

    idle(){
        this.play(WARRIOR_ANIMATION[this.color]["IDLE"].key, true)
        this.setVelocityX(0)
        this.setVelocityY(0)
    }

    moveTo(x: number, y: number){
        this.cancelAttack()

        this.targetX = x
        this.targetY = y
        this.isMoving = true

        if(this.targetX < this.x) this.setFlipX(true)
        else this.setFlipX(false)

        this.play(WARRIOR_ANIMATION[this.color]["RUN"].key, true)
        this.scene.physics.moveTo(this, x, y, this.speed);
    }

    attack(target?: Unit){
        if (target && !this.isTargetInRange(target, WARRIOR_PROPERTIES.ATTACK_RANGE)) {
            this.cancelAttack()
            return
        }

        this.isMoving = false
        this.targetX = undefined
        this.targetY = undefined
        this.setVelocity(0, 0)

        if (this.attackTimeout) {
            clearTimeout(this.attackTimeout)
            this.attackTimeout = undefined
        }

        if (this.attackCompleteCallback) {
            this.off(Phaser.Animations.Events.ANIMATION_COMPLETE, this.attackCompleteCallback)
            this.attackCompleteCallback = undefined
        }

        this.attackTarget = target

        this.play(WARRIOR_ANIMATION[this.color]["ATTACK1"].key, true)
        this.isAttacking = true

        this.attackCompleteCallback = () => {
            if (!target) {
                this.isAttacking = false
                this.attackCompleteCallback = undefined
                return
            }

            this.attackTimeout = setTimeout(() => {
                if (this.attackTarget === target) {
                    this.attack(target)
                }
            }, WARRIOR_PROPERTIES.ATTACK_DELAY)
        }

        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.attackCompleteCallback)
    }

    private cancelAttack(){
        if (this.attackTimeout) {
            clearTimeout(this.attackTimeout)
            this.attackTimeout = undefined
        }

        if (this.attackCompleteCallback) {
            this.off(Phaser.Animations.Events.ANIMATION_COMPLETE, this.attackCompleteCallback)
            this.attackCompleteCallback = undefined
        }

        this.attackTarget = undefined
        this.isAttacking = false

        if (!this.isMoving) {
            this.idle()
        }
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
        if (!this.isTargetInRange(target, WARRIOR_PROPERTIES.ATTACK_RANGE)) return

        this.cancelAttack()
        this.attack(target)
    }
}
