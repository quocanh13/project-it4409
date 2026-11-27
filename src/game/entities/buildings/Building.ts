import * as Phaser from "phaser"
import { Unit } from "../units/Unit"
import { SpritesheetConfig } from "../../types/configs"
import { CombatEntity } from "../CombatEntity"
import { UnitType } from "../../types/units"
import { BUILDING_COLOR, BUILDING_TYPE, BuildingColor, BuildingType } from "../../types/buildings"
import { GameScene } from "../../scenes/GameScene"
import { DEPTH } from "../../configs/game"

export const BUILDING_FOOTPRINT = { width: 0.9, height: 0.45 }

export abstract class Building extends CombatEntity{
    public factionId: number
    formationTier = 5
    protected hp: number = this.getMaxHp()

    abstract getDefaultSpritesheet(): SpritesheetConfig
    abstract getHeight(): number
    abstract getWidth(): number
    abstract update(): void
    abstract spawnUnit(unitType: UnitType): void

    playIdle(): void {}

    getColor(): BuildingColor | undefined {
        const color = this.getDefaultSpritesheet().key.split('-')[0].toUpperCase()
        return BUILDING_COLOR.find(candidate => candidate === color)
    }

    getBuildingType(): BuildingType | undefined {
        const type = this.getDefaultSpritesheet().key.split('-')[1]?.toUpperCase()
        return BUILDING_TYPE.find(candidate => candidate === type)
    }

    constructor(scene: Phaser.Scene, x: number, y: number, factionId: number, texture: string = ""){
        super(scene, x, y, texture)
        this.factionId = factionId
        const gameScene = scene as GameScene
        gameScene.gamePhysics.addBuilding(this)
    }

    init(){
        const spritesheet = this.getDefaultSpritesheet()
        this.setTexture(spritesheet.key, 0)

        this.scene.add.existing(this);
        this.scene.physics.add.existing(this);

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        // Above the map layers (terrain and map objects use depths below 40).
        this.setDepth(DEPTH.BULDING)
        this.playIdle()
        this.blockMap()
    }
    /** Units walk around the walls; the roof above them only hides what is behind. */
    getFootprint() {
        return this.getBaseFootprint(BUILDING_FOOTPRINT.width, BUILDING_FOOTPRINT.height)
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
