import * as Phaser from 'phaser';
import { CAVEBORN_SPRITESHEETS } from '../../configs/spritesheets/units/caveborn';
import { CAVEBORN_ANIMATIONS } from '../../configs/animations/units/caveborn';
import { LIZARD_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Units';
import { Entity } from '../Entity';
import { Building } from '../buildings/Building';
import { GameScene } from '../../scenes/GameScene';

export class Lizard extends Unit {
    protected hp = LIZARD_PROPERTIES.MAX_HP

    private targetX?: number
    private targetY?: number
    private attackTarget?: Entity
    private attackCompleteCallback?: () => void
    isAttacking: boolean = false
    isMoving: boolean = false

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number
    ) {
        const spritesheet = CAVEBORN_SPRITESHEETS.LIZARD.IDLE
        super(scene, x, y, spritesheet.key);

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(CAVEBORN_ANIMATIONS.LIZARD.IDLE)
    }

    idle(){
        this.play(CAVEBORN_ANIMATIONS.LIZARD.IDLE.key, true)
        this.setVelocityX(0)
        this.setVelocityY(0)
    }

    hit(){
        this.play(CAVEBORN_ANIMATIONS.LIZARD.HIT.key, true)
    }

    moveTo(x: number, y: number){
        this.cancelAttack()

        this.targetX = x
        this.targetY = y
        this.isMoving = true

        if(this.targetX < this.x) this.setFlipX(true)
        else this.setFlipX(false)

        this.play(CAVEBORN_ANIMATIONS.LIZARD.RUN.key, true)
        this.scene.physics.moveTo(this, x, y, LIZARD_PROPERTIES.SPEED);
    }

    getDamage(): number {
        return LIZARD_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return LIZARD_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return CAVEBORN_SPRITESHEETS.LIZARD.IDLE.size.height * CAVEBORN_SPRITESHEETS.LIZARD.IDLE.scale
    }
    getWidth(): number {
        return CAVEBORN_SPRITESHEETS.LIZARD.IDLE.size.width * CAVEBORN_SPRITESHEETS.LIZARD.IDLE.scale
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
        if(!this.isTargetInRange(target, LIZARD_PROPERTIES.ATTACK_RANGE)) return false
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

        this.play(CAVEBORN_ANIMATIONS.LIZARD.ATTACK.key, true)

        this.attackCompleteCallback = () => {
            this.idle()
            if(!this.canAttack(target)) return
            target.takeDamage(this)

            setTimeout(()=>{
                if(!this.attackCompleteCallback) return
                this.attack(target)
            }, LIZARD_PROPERTIES.ATTACK_DELAY)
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
        if (!this.isTargetInRange(target, LIZARD_PROPERTIES.ATTACK_RANGE)) return
        if(target == this.attackTarget) return

        this.isAttacking = true
        this.attackTarget = target
        this.attack(target)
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
}
