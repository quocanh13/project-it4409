import * as Phaser from "phaser"
import { GameScene } from "../../scenes/GameScene"
import { SmallBar } from "../../ui/SmallBar"
import { SMALL_BAR_BASE_SPRITESHEETS } from "../../configs/spritesheets/ui/small_bar"
import { Entity } from "../Entity"

export abstract class Unit extends Entity{
    abstract moveTo(x: number, y: number): void
    abstract useAbility(target: Entity): void

    protected isTargetInRange(
        target: Entity,
        range: number
    ): boolean {
        const selfCenter = this.getCenter()
        const targetCenter = target.getCenter()

        return Phaser.Math.Distance.Between(
            selfCenter.x,
            selfCenter.y,
            targetCenter.x,
            targetCenter.y
        ) <= range
    }

    constructor(scene: Phaser.Scene, x: number, y: number, texture: string  ){
        super(scene, x, y, texture)
        this.setDepth(50)
    }

    abstract getDamage(): number
    abstract getMaxHp(): number
    abstract takeDamage(enemy: Entity): void
    abstract getHeight(): number
    abstract getWidth(): number
    updateHpBar(){
        const p = this.hp/this.getMaxHp()
        this.hpBar.setFill(p)
    }
    takeHealing(healedHp: number){
        this.hp = Math.min(this.hp + healedHp, this.getMaxHp())
        this.updateHpBar()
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