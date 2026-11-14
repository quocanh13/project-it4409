import * as Phaser from "phaser"
import { SMALL_BAR_BASE_SPRITESHEETS } from "../../configs/spritesheets/ui/small_bar"
import { Entity } from "../Entity"
import { Unit } from "../units/Units"

export abstract class Resource extends Entity{
    constructor(scene: Phaser.Scene, x: number, y: number, texture: string  ){
        super(scene, x, y, texture)
        this.setDepth(80)
    }

    abstract getMaxHp(): number
    abstract getHeight(): number
    abstract getWidth(): number
    
    takeDamage(attacker: Unit): void {
        this.hp -= attacker.getDamage()
        this.updateHpBar()
        if(this.hp <= 0)
            this.destroy()
    }
    updateHpBar(){
        const p = this.hp/this.getMaxHp()
        this.hpBar.setFill(p)
    }
    update(){
    }
    destroy(fromScene?: boolean){
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
}