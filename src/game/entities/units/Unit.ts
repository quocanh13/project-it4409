import * as Phaser from "phaser"
import { GameScene } from "../../scenes/GameScene"
import { SmallBar } from "../../ui/SmallBar"
import { SMALL_BAR_BASE_SPRITESHEETS } from "../../configs/spritesheets/ui/small_bar"
import { Entity } from "../Entity"
import { Building } from "../buildings/Building"

export abstract class Unit extends Entity{
    protected abstract attackRange: number;
    protected attackTarget?: Entity
    isAttacking: boolean = false

    abstract moveTo(x: number, y: number): void
    abstract useAbility(target: Entity): void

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

    constructor(scene: Phaser.Scene, x: number, y: number, texture: string  ){
        super(scene, x, y, texture)
        this.setDepth(50)
    }

    abstract getDamage(): number
    abstract getMaxHp(): number
    abstract getHeight(): number
    abstract getWidth(): number

    canUseAbility(target: Entity): boolean {
        if(target != this.attackTarget || !this.isAttacking || !target.active) return false
        if(!(target instanceof Unit || target instanceof Building)) return false
        if(!this.isTargetInRange(target, this.attackRange)) return false
        return true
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
        if(!this.isAttacking) this.useAbility(attacker)
        return false
    }
    update(){
        const d = SMALL_BAR_BASE_SPRITESHEETS.size.width*2*SMALL_BAR_BASE_SPRITESHEETS.scale/2
        this.hpBar.setPosition(this.x - d, this.y - this.getHpBarTopDistanceRatio()*this.getHeight())
    }
    destroy(fromScene?: boolean){
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
}