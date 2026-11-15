import * as Phaser from 'phaser';
import { TURTLE_SPRITESHEETS } from '../../configs/spritesheets/units/turtle';
import { TURTLE_ANIMATIONS } from '../../configs/animations/units/turtle';
import { TURTLE_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { Entity } from '../Entity';
import { GameScene } from '../../scenes/GameScene';
import { TURTLE_HP_BAR } from '../../ui/hp_bar/config/units';

export class Turtle extends Unit {
    protected hp = TURTLE_PROPERTIES.MAX_HP
    protected attackRange = TURTLE_PROPERTIES.ATTACK_RANGE

    private targetX?: number
    private targetY?: number
    private attackCompleteCallback?: () => void
    isMoving: boolean = false

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number
    ) {
        const spritesheet = TURTLE_SPRITESHEETS.IDLE
        super(scene, x, y, spritesheet.key);

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(TURTLE_ANIMATIONS.IDLE)
    }

    idle(){
        this.play(TURTLE_ANIMATIONS.IDLE.key, true)
        this.setVelocityX(0)
        this.setVelocityY(0)
    }

    guardIn(){
        this.play(TURTLE_ANIMATIONS.GUARD_IN.key, true)
    }

    guardOut(){
        this.play(TURTLE_ANIMATIONS.GUARD_OUT.key, true)
    }

    moveTo(x: number, y: number){
        this.cancelAttack()

        this.targetX = x
        this.targetY = y
        this.isMoving = true

        if(this.targetX < this.x) this.setFlipX(true)
        else this.setFlipX(false)

        this.play(TURTLE_ANIMATIONS.RUN.key, true)
        this.scene.physics.moveTo(this, x, y, TURTLE_PROPERTIES.SPEED);
    }

    getDamage(): number {
        return TURTLE_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return TURTLE_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return TURTLE_SPRITESHEETS.IDLE.size.height * TURTLE_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return TURTLE_SPRITESHEETS.IDLE.size.width * TURTLE_SPRITESHEETS.IDLE.scale
    }
    protected getHpBarScale() {
        return TURTLE_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return TURTLE_HP_BAR.topDistanceRatio
    }

    attack(target: Entity){
        if(target != this.attackTarget || !this.isAttacking) return
        if(!this.canUseAbility(target)){
            this.idle()
            this.cancelAttack()
            return
        }
        const targetX = target.body!.x + target.body!.width / 2
        if(targetX < this.body!.x)
            this.setFlipX(true)
        else
            this.setFlipX(false)

        this.play(TURTLE_ANIMATIONS.ATTACK.key, true)

        this.attackCompleteCallback = () => {
            this.idle()
            if(!this.canUseAbility(target)) return
            target.takeDamage(this)

            setTimeout(()=>{
                if(!this.attackCompleteCallback) return
                this.attack(target)
            }, TURTLE_PROPERTIES.ATTACK_DELAY)
        }

        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.attackCompleteCallback)
    }

    protected clearAttackCallback(){
        if(!this.attackCompleteCallback) return

        this.off(
            Phaser.Animations.Events.ANIMATION_COMPLETE,
            this.attackCompleteCallback
        )
        this.attackCompleteCallback = undefined
    }

    private cancelAttack(){
        this.clearAttackCallback()
        this.isAttacking = false
        this.attackTarget = undefined
    }

    useAbility(target: Entity): void {
        if (!this.isTargetInRange(target, this.attackRange)) return
        if(target == this.attackTarget) return

        this.isAttacking = true
        this.attackTarget = target
        this.attack(target)
    }

    die(){
        this.destroy()
    }

    update(){
        super.update()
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
}
