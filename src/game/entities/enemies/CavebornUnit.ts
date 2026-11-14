import * as Phaser from "phaser"
import { Unit } from "../units/Units"
import { Entity } from "../Entity"
import { Building } from "../buildings/Building"
import { GameScene } from "../../scenes/GameScene"
import { CavebornAction, CavebornUnitType } from "../../types/enemies"
import {
    CAVEBORN_SPRITESHEETS,
    CAVEBORN_SPRITESHEETS_BY_KEY
} from "../../configs/spritesheets/enemies/caveborn"
import { CAVEBORN_ANIMATIONS } from "../../configs/animations/enemies/caveborn"
import { CAVEBORN_PROPERTIES } from "../../configs/properties/enemies"

export abstract class CavebornUnit extends Unit {
    protected hp: number = 0
    protected readonly enemyType: CavebornUnitType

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
        type: CavebornUnitType
    ) {
        const spritesheet = CAVEBORN_SPRITESHEETS[type].IDLE
        super(scene, x, y, spritesheet.key)

        this.enemyType = type
        this.hp = this.getMaxHp()

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(this.getAnimation("IDLE"))
    }

    protected getAnimation(action: CavebornAction) {
        return CAVEBORN_ANIMATIONS[this.enemyType][action]
    }

    idle(){
        this.play(this.getAnimation("IDLE").key, true)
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

        this.play(this.getAnimation("RUN").key, true)
        this.scene.physics.moveTo(this, x, y, CAVEBORN_PROPERTIES[this.enemyType].SPEED);
    }

    getDamage(): number {
        return CAVEBORN_PROPERTIES[this.enemyType].DAMAGE
    }
    getMaxHp(): number {
        return CAVEBORN_PROPERTIES[this.enemyType].MAX_HP
    }
    getHeight(): number {
        return this.spritesheet.size.height * this.spritesheet.scale
    }
    getWidth(): number {
        return this.spritesheet.size.width * this.spritesheet.scale
    }
    private get spritesheet() {
        return CAVEBORN_SPRITESHEETS_BY_KEY[this.texture.key] ?? CAVEBORN_SPRITESHEETS.BEAR.IDLE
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
        if(!this.isTargetInRange(target, CAVEBORN_PROPERTIES[this.enemyType].ATTACK_RANGE)) return false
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

        this.play(this.getAnimation("ATTACK").key, true)

        this.attackCompleteCallback = () => {
            this.idle()
            if(!this.canAttack(target)) return
            target.takeDamage(this)

            setTimeout(()=>{
                if(!this.attackCompleteCallback) return
                this.attack(target)
            }, CAVEBORN_PROPERTIES[this.enemyType].ATTACK_DELAY)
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
        if (!this.isTargetInRange(target, CAVEBORN_PROPERTIES[this.enemyType].ATTACK_RANGE)) return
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
