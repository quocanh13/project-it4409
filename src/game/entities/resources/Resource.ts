import * as Phaser from "phaser"
import { Entity } from "../Entity"
import { Unit } from "../units/Unit"
import { DEPTH } from "../../configs/game"

export abstract class Resource extends Entity{
    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        texture: string,
        isCreateHpBar = true
    ){
        super(scene, x, y, altitudeLevel, texture, isCreateHpBar)
        this.setDepth(DEPTH.RESOURCE)
    }

    abstract getMaxHp(): number
    abstract getHeight(): number
    abstract getWidth(): number
    abstract getResourceQuantity(): number
    abstract getMaxResourceQuantity(): number
    abstract getRemainResourceQuantity(): number
    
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
        this.hpBar.setFill(p)
    }
    update(){
    }
    destroy(fromScene?: boolean){
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
    public onClick(_target: Entity): void {
    }
}