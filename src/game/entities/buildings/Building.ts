import * as Phaser from "phaser"
import { Entity } from "../Entity"
import { Unit } from "../units/Units"
import { BUILDING_TYPE, BuildingColor, BuildingType } from "../../types/buildings"
import { GameScene } from "../../scenes/GameScene"

export abstract class Building extends Entity{
    protected color?: BuildingColor
    protected hp: number = this.getMaxHp()

    constructor(scene: Phaser.Scene, x: number, y: number, texture: string, color?: BuildingColor){
        super(scene, x, y, texture)

        const gameScene = scene as GameScene
        gameScene.entities.add(this)

        this.color = color
        this.setDepth(40)
    }

    abstract getHeight(): number
    abstract getWidth(): number
    abstract update(): void

    getColor(): BuildingColor | undefined {
        return this.color
    }

    getBuildingType(): BuildingType | undefined {
        if (!this.color) return undefined
        const textureType = this.texture.key.split('-')[1]?.toUpperCase()
        return BUILDING_TYPE.find(type => type === textureType)
    }

    getHpBarTopDistanceRatio(): number {
        return 0.4
    }
    getHpBarWidth(): number {
        return 150
    }
    takeDamage(enemy: Unit){
        this.hp -= enemy.getDamage()
        this.updateHpBar()
        if(this.hp <= 0){
            this.destroy()
            return true
        }
        return false
    }
    destroy(fromScene?: boolean){
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
}
