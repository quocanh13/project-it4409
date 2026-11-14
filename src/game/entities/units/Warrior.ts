import * as Phaser from 'phaser';
import { WARRIOR_SPRITESHEETS, WARRIOR_BASE_SPRITESHEET } from '../../configs/spritesheets/units/warrior';
import { WarriorColor } from '../../types/units';
import { WARRIOR_ANIMATION } from '../../configs/animations/units/warrior';
import { WARRIOR_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Units';
import { Entity } from '../Entity';
import { Building } from '../buildings/Building';
import { GameScene } from '../../scenes/GameScene';

export class Warrior extends Unit {
    protected hp = WARRIOR_PROPERTIES.MAX_HP;
    private color!: WarriorColor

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
        color: WarriorColor
    ) {
        const spritesheet = WARRIOR_SPRITESHEETS[color].IDLE
        super(scene, x, y, spritesheet.key);
        this.color = color

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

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
        this.targetX = x
        this.targetY = y
        this.isMoving = true
        this.isAttacking = false

        if(this.targetX < this.x) this.setFlipX(true)
        else this.setFlipX(false)

        this.play(WARRIOR_ANIMATION[this.color]["RUN"].key, true)
        this.scene.physics.moveTo(this, x, y, WARRIOR_PROPERTIES.SPEED);
    }

    getDamage(): number {
        return WARRIOR_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return WARRIOR_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return WARRIOR_BASE_SPRITESHEET.size.height * WARRIOR_BASE_SPRITESHEET.scale
    }
    getWidth(): number {
        return WARRIOR_BASE_SPRITESHEET.size.width * WARRIOR_BASE_SPRITESHEET.scale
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

    canAttack(target: Entity){
        if(target != this.attackTarget || !this.isAttacking || !target.active) return false
        if(!(target instanceof Unit || target instanceof Building)) return false
        if(!this.isTargetInRange(target, WARRIOR_PROPERTIES.ATTACK_RANGE)) return false
        return true
    }

    attack(target: Entity){
        if(target != this.attackTarget || !this.isAttacking) return
        if(!this.canAttack(target)){
            this.idle()
            this.cancelAttack()
            return
        }
        const targetX = target.body!.x + target.body!.width / 2
        if(targetX < this.body!.x)
            this.setFlipX(true)
        else 
            this.setFlipX(false)

        this.play(WARRIOR_ANIMATION[this.color]["ATTACK1"].key, true)

        this.attackCompleteCallback = () => {
            this.idle()
            if(!this.canAttack(target)) return
            target.takeDamage(this)
            
            setTimeout(()=>{
                if(!this.attackCompleteCallback) return
                this.attack(target)
            }, WARRIOR_PROPERTIES.ATTACK_DELAY)
            
        }

        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.attackCompleteCallback)
    }

    private cancelAttack(){
        this.isAttacking = false
        this.attackTarget = undefined
    }

    useAbility(target: Entity): void {
        if (!this.isTargetInRange(target, WARRIOR_PROPERTIES.ATTACK_RANGE)) return
        if(target == this.attackTarget) return

        this.isAttacking = true
        this.attackTarget = target
        this.attack(target)
    }

    takeDamage(enemy: Unit){
        const enemyDamge = enemy.getDamage()
        this.hp -= enemyDamge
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
}
