import * as Phaser from "phaser"
import { Unit } from "../units/Unit"
import { SpritesheetConfig } from "../../types/configs"
import { CombatEntity } from "../CombatEntity"
import { UnitType } from "../../types/units"
import { GameScene } from "../../scenes/GameScene"
import { DEPTH } from "../../configs/game"
import { Entity } from "../Entity"

export abstract class Building extends CombatEntity{
    public factionId: number
    formationTier = 5
    protected hp: number = this.getMaxHp()

    abstract getDefaultSpritesheet(): SpritesheetConfig
    abstract getHeight(): number
    abstract getWidth(): number
    abstract update(): void
    abstract spawnUnit(unitType: UnitType): Unit | void

    playIdle(): void {}

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number,
        texture: string = ""
    ){
        super(scene, x, y, altitudeLevel, texture)
        this.factionId = factionId
        const gameScene = scene as GameScene
        gameScene.gamePhysics.addBuilding(this)
        this.setDepth(DEPTH.BULDING)
    }

    init(){
        const spritesheet = this.getDefaultSpritesheet()
        this.setTexture(spritesheet.key, 0)

        this.scene.add.existing(this);
        this.scene.physics.add.existing(this);

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.playIdle()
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
    public onClick(target: Entity): void {
    }
}