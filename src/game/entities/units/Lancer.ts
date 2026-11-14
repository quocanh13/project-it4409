import * as Phaser from 'phaser';
import { LANCER_SPRITESHEETS, LANCER_BASE_SPRITESHEET } from '../../configs/spritesheets/units/lancer';
import { LANCER_ANIMATIONS } from '../../configs/animations/units/lancer';
import { LANCER_DIRECTION, LancerAction, LancerColor, LancerDirection } from '../../types/units';
import { LANCER_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Units';
import { Entity } from '../Entity';
import { Building } from '../buildings/Building';
import { GameScene } from '../../scenes/GameScene';

export class Lancer extends Unit {
    protected hp = LANCER_PROPERTIES.MAX_HP
    private color!: LancerColor

    private targetX?: number
    private targetY?: number
    private attackTarget?: Entity
    private attackCompleteCallback?: () => void
    isAttacking: boolean = false
    isMoving: boolean = false

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        color: LancerColor
    ) {
        const spritesheet = LANCER_SPRITESHEETS[color].IDLE
        super(scene, x, y, spritesheet.key);

        this.color = color
        
        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(LANCER_ANIMATIONS[color].IDLE)
    }

    idle(){
        this.play(LANCER_ANIMATIONS[this.color]["IDLE"].key, true)
        this.setVelocityX(0)
        this.setVelocityY(0)
    }

    defend(direction: LancerDirection){
        const action = `${direction}_DEFENCE` as LancerAction
        this.play(LANCER_ANIMATIONS[this.color][action].key, true)
    }

    private getDirectionTo(target: Entity): LancerDirection {
        const w0 = this.body!.width/2
        const h0 = this.body!.height/2
        const x0 = this.body!.x + w0
        const y0 = this.body!.y + h0

        const w1 = target.body!.width/2
        const h1 = target.body!.height/2
        const x1 = target.body!.x + w1
        const y1 = target.body!.y + h1
        
        this.setFlipX(x0 > x1)
        if(x0 >= x1 - w1*0.7 && x0 <= x1 + w1*0.7){
            if(y0 <= y1 - h1) return "DOWN"
            else if(y0 >= y1 + h1) return "UP"
        } else {
            if(y0 <= y1 - h1*0.7) return "DOWNRIGHT"
            else if(y0 >= y1 + h1*0.7) return "UPRIGHT"
        }
        return "RIGHT"
    }

    moveTo(x: number, y: number){
        this.cancelAttack()

        this.targetX = x
        this.targetY = y
        this.isMoving = true

        if(this.targetX < this.x) this.setFlipX(true)
        else this.setFlipX(false)

        this.play(LANCER_ANIMATIONS[this.color]["RUN"].key, true)
        this.scene.physics.moveTo(this, x, y, LANCER_PROPERTIES.SPEED);
    }

    getDamage(): number {
        return LANCER_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return LANCER_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return LANCER_BASE_SPRITESHEET.size.height * LANCER_BASE_SPRITESHEET.scale
    }
    getWidth(): number {
        return LANCER_BASE_SPRITESHEET.size.width * LANCER_BASE_SPRITESHEET.scale
    }

    protected override isTargetInRange(target: Entity, range: number): boolean {
        if(!target.body) return false

        const selfCenter = this.getCenter()
        const targetCenter = target.getCenter()
        const halfWidth = target.body.width / 2
        const halfHeight = target.body.height / 2

        const closestX = Phaser.Math.Clamp(selfCenter.x, targetCenter.x - halfWidth, targetCenter.x + halfWidth)
        const closestY = Phaser.Math.Clamp(selfCenter.y, targetCenter.y - halfHeight, targetCenter.y + halfHeight)

        return Phaser.Math.Distance.Between(selfCenter.x, selfCenter.y, closestX, closestY) <= range
    }

    canAttck(target: Entity){
        if(target != this.attackTarget || !this.isAttacking || !target.active) return false
        if(!(target instanceof Unit || target instanceof Building)) return false
        if(!this.isTargetInRange(target, LANCER_PROPERTIES.ATTACK_RANGE)) return false
        return true
    }

    attack(target: Entity){
        if(!this.canAttck(target)){
            this.idle()
            this.cancelAttack()
            return
        }

        this.clearAttackCallback()

        const direction = this.getDirectionTo(target)
        const action = `${direction}_ATTACK` as LancerAction

        this.play(LANCER_ANIMATIONS[this.color][action].key, true)

        this.attackCompleteCallback = () => {
            this.defend(direction)

            if(!this.canAttck(target)) return

            target.takeDamage(this)

            const callback = this.attackCompleteCallback
            setTimeout(()=>{
                if(this.attackCompleteCallback !== callback) return
                this.attack(target)
            }, LANCER_PROPERTIES.ATTACK_DELAY)
        }

        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.attackCompleteCallback)
    }

    private clearAttackCallback(){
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

    takeDamage(enemy: Unit){
        const enemyDamage = enemy.getDamage()
        this.hp -= enemyDamage
        this.updateHpBar()
        if(this.hp <= 0){
            this.die()
            return true
        }
        return false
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

    useAbility(target: Entity): void {
        if (!this.isTargetInRange(target, LANCER_PROPERTIES.ATTACK_RANGE)) return
        if(target == this.attackTarget) return

        this.isAttacking = true
        this.attackTarget = target
        this.attack(target)
    }
}
