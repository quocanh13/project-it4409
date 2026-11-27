import * as Phaser from "phaser"
import { Entity } from "../Entity"
import { Unit } from "../units/Unit"
import type { ResourceType } from "../../economy/ResourceStore"

export abstract class Resource extends Entity{
    abstract readonly resourceType: ResourceType

    constructor(scene: Phaser.Scene, x: number, y: number, texture: string){
        super(scene, x, y, texture, false)
        this.setDepth(80)
    }

    abstract getMaxHp(): number
    abstract getHeight(): number
    abstract getWidth(): number
    abstract getResource(): number

    showHpBar(): void {
        if (!this.hpBar) this.createHpBar()
        this.updateHpBar()
        super.showHpBar()
    }

    hideHpBar(): void {
        this.hpBar?.setVisible(false)
    }
    
    takeDamage(attacker: Unit) {
        this.hp -= attacker.getDamage()
        this.updateHpBar()
        if(this.hp <= 0){
            this.destroy()
            return true
        }
        return false
    }
    updateHpBar(){
        const p = this.hp/this.getMaxHp()
        this.hpBar?.setFill(p)
    }
    update(){
    }
}
