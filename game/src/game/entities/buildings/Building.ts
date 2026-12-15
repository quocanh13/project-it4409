import * as Phaser from "phaser"
import { Unit } from "../units/Unit"
import { SpritesheetConfig } from "../../types/configs"
import { CombatEntity } from "../CombatEntity"
import { UnitType } from "../../types/units"
import { GameScene } from "../../scenes/GameScene"
import { CALL_FOR_HELP_DELAY, DEPTH } from "../../configs/game"
import { Entity } from "../Entity"
import { deterministicInt } from "../../utils/random"
import { BuildingProperty } from "../../types/buildings"

export abstract class Building extends CombatEntity{
    networkType?: import('../../configs/buildable').PlaceableBuildingType
    public factionId: number
    formationTier = 5
    protected hp: number = this.getMaxHp()
    protected canCallForHelp = true
    private capacityReleased = false
    private spawnIndex = 0

    abstract getDefaultSpritesheet(): SpritesheetConfig
    abstract getHeight(): number
    abstract getWidth(): number
    abstract update(): void
    abstract spawnUnit(unitType: UnitType): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit | void
    getCapacity(): number {
        return 0
    }
    getSpawnableUnitTypes(): readonly UnitType[] {
        return []
    }
    protected releaseCapacity(): void {}
    protected createUnit(_unitType: UnitType): Unit {
        throw new Error("This building cannot create units")
    }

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

    playIdle(): void {}

    getNearPosition(hh = 0) : {x: number, y: number}{
        const random = deterministicInt(-3, 3, `spawn:${this.factionId}:${this.x}:${this.y}:${this.spawnIndex++}`)
        const halfWidth = this.getWidth() / 2
        const halfHeight = this.getHeight() / 2
        const x = this.x + halfWidth/3*random
        const y = this.y + halfHeight*1.1 + hh
        return {x, y}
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
        if(this.canCallForHelp){
            this.canCallForHelp = false
            this.scene.time.delayedCall(CALL_FOR_HELP_DELAY, () => this.canCallForHelp = true)
            this.callForHelp(this, enemy)
        }
        if(this.hp <= 0){
            this.destroy()
            return true
        }
        return false
    }
    protected trySpawnUnit(
        unitType: UnitType,
        properties: BuildingProperty
    ): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit {
        if(!properties.CAN_SPAWN.includes(unitType))
            throw new Error("Invalid Unit Type")

        const gameState = (this.scene as GameScene).gameState
        const message = gameState.canSpawn(unitType)
        if(message != "OK") return message

        gameState.reserveUnit(unitType)
        const unit = this.createUnit(unitType)
        const {x, y} = this.getNearPosition(unit.body!.halfHeight + 5)
        unit.changeToMoveSate(x, y)
        return unit
    }
    destroy(fromScene?: boolean){
        if(this.capacityReleased){
            super.destroy(fromScene)
            return
        }
        this.capacityReleased = true
        if (this.factionId === (this.scene as GameScene).gameState?.factionId)
            this.releaseCapacity()
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
    public onClick(_target: Entity): void {
    }
}
