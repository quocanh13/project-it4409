import * as Phaser from "phaser"
import { Entity } from "../Entity"
import { Building } from "../buildings/Building"
import { SpritesheetConfig } from "../../types/configs"
import { GameScene } from "../../scenes/GameScene"
import { DEPTH } from "../../configs/game"
import { FactionEntity } from "../FactionEntity"

export abstract class Unit extends FactionEntity{
    public factionId: number
    protected attackTarget?: Entity
    protected isUsingAbility: boolean = false
    protected isMoving = false
    protected moveToX?: number
    protected moveToY?: number
    protected useAbilityCompleCallback?: (
        animation: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
    ) => void

    abstract getDefaultSpritesheet(): SpritesheetConfig
    abstract getDamage(): number
    abstract getMaxHp(): number
    abstract getHeight(): number
    abstract getWidth(): number
    abstract getSpeed(): number
    abstract getAttackRange(): number
    abstract getUseAbilityDelay(): number
    
    abstract playIdle(): void
    abstract playMove(): void
    abstract playUseAbility(): void

    constructor(scene: Phaser.Scene, x: number, y: number, factionId: number, texture = ""){
        super(scene, x, y, texture)
        this.factionId = factionId
    }

    init(){
        const spritesheet = this.getDefaultSpritesheet()
        this.setTexture(spritesheet.key, 0)
        
        const gameScene = this.scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setDepth(DEPTH.UNIT)
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.playIdle()
    }

    idle(){
        if(!this.active) return

        this.playIdle()
        this.setVelocityX(0)
        this.setVelocityY(0)
    }
    moveTo(x: number, y: number){
        this.clearUseAbilityCallback()
        this.cancelUseAbility()

        this.moveToX = x
        this.moveToY = y
        this.isMoving = true

        if(this.moveToX < this.x) this.setFlipX(true)
        else this.setFlipX(false)

        this.playMove()
        this.scene.physics.moveTo(this, x, y, this.getSpeed());
    }
    protected isTargetInRange(
        target: Entity,
        range: number
    ): boolean {
        if(!this.body || !target.body) return false

        const selfLeft = this.body.x
        const selfRight = this.body.x + this.body.width
        const selfTop = this.body.y
        const selfBottom = this.body.y + this.body.height

        const targetLeft = target.body.x
        const targetRight = target.body.x + target.body.width
        const targetTop = target.body.y
        const targetBottom = target.body.y + target.body.height

        const gapX = Math.max(0, targetLeft - selfRight, selfLeft - targetRight)
        const gapY = Math.max(0, targetTop - selfBottom, selfTop - targetBottom)

        return Math.hypot(gapX, gapY) <= range
    }
    canUseAbility(target: Entity): boolean {
        if(target != this.attackTarget || !this.isUsingAbility || !target.active) return false
        if(!(target instanceof Unit || target instanceof Building)) return false
        if(this.factionId == target.factionId) return false
        if(!this.isTargetInRange(target, this.getAttackRange())) return false
        return true
    }
    useAbility(target: Entity){
        if(target != this.attackTarget || !this.isUsingAbility) return
        if(!this.canUseAbility(target)){
            this.idle()
            this.cancelUseAbility()
            return
        }
        const moveToX = target.body!.x + target.body!.width / 2
        if(moveToX < this.body!.x)
            this.setFlipX(true)
        else 
            this.setFlipX(false)

        this.playUseAbility()
        this.useAbilityCompleCallback = () => {
            this.idle()
            if(!this.canUseAbility(target)) return
            target.takeDamage(this)
            
            setTimeout(()=>{
                if(!this.useAbilityCompleCallback) return
                this.useAbility(target)
            }, this.getUseAbilityDelay())
            
        }

        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
    }
    protected cancelUseAbility(){
        this.isUsingAbility = false
        this.attackTarget = undefined
    }
    protected clearUseAbilityCallback(){
        if(!this.useAbilityCompleCallback) return

        this.off(
            Phaser.Animations.Events.ANIMATION_COMPLETE,
            this.useAbilityCompleCallback
        )
        this.useAbilityCompleCallback = undefined
    }

    updateHpBar(){
        const p = this.hp/this.getMaxHp()
        this.hpBar.setFill(p)
    }
    takeHealing(healedHp: number){
        this.hp = Math.min(this.hp + healedHp, this.getMaxHp())
        this.updateHpBar()
    }
    takeDamage(attacker: Unit): boolean {
        this.hp -= attacker.getDamage()
        this.updateHpBar()
        if(this.hp <= 0){
            this.destroy()
            return true
        }
        if(!this.isUsingAbility) this.interact(attacker)
        return false
    }

    interact(target: Entity): void {
        if (!this.isTargetInRange(target, this.getAttackRange())) return
        if(target == this.attackTarget) return

        this.isUsingAbility = true
        this.attackTarget = target
        this.useAbility(target)
    }
    update(){
        super.update()
        if (!this.isMoving) return;

        const distance = Phaser.Math.Distance.Between(
            this.x,
            this.y,
            this.moveToX!,
            this.moveToY!
        );

        if (distance <= 5) {
            this.setVelocity(0, 0);
            this.isMoving = false;
            this.moveToX = undefined
            this.moveToY = undefined
            this.idle();
        }
    }
    die(){
        this.destroy()
    }
    destroy(fromScene?: boolean){
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
}