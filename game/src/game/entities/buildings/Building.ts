import * as Phaser from "phaser"
import { Unit } from "../units/Unit"
import { SpritesheetConfig } from "../../types/configs"
import type { ConstructionSprite } from "../../configs/spritesheets/buildings"
import { getConstructionTexture } from "./constructionTexture"
import { CombatEntity } from "../CombatEntity"
import { UnitType } from "../../types/units"
import { GameScene } from "../../scenes/GameScene"
import type { Capacity, GameState } from "../../scenes/GameState"
import { CALL_FOR_HELP_DELAY, DEPTH } from "../../configs/game"
import { UNIT_PROPERTIES } from "../../configs/properties/units"
import { Entity } from "../Entity"
import { deterministicInt } from "../../utils/random"
import { BuildingProperty } from "../../types/buildings"

/** A building that has just been placed has this share of its HP, and gains the rest while it is built. */
const FOUNDATION = 0.1
const BUILD_STEP = 250
/** How far (px) the water may be from a building that makes boats. */
const LAUNCH_RANGE = 400
/** How far (px) from its building a new unit may go to get into the open. */
const EXIT_RANGE = 400

/** Why a building does not take an order to train a unit. */
export type TrainingRefusal = "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | "QUEUE" | "UNBUILT" | "WATER" | "CANT_TRAIN"

export abstract class Building extends CombatEntity{
    networkType?: import('../../configs/buildable').PlaceableBuildingType
    public factionId: number
    formationTier = 5
    protected hp: number = this.getMaxHp()
    protected canCallForHelp = true
    private capacityCounted = false
    private spawnIndex = 0
    private built = true
    private construction?: Phaser.Time.TimerEvent
    /** The units ordered, the first one in training: `started` is the scene's time. */
    private training: { unitType: UnitType, started: number, duration: number }[] = []
    private trainer?: Phaser.Time.TimerEvent

    abstract getDefaultSpritesheet(): SpritesheetConfig
    /** What it looks like while it is being built. */
    protected getConstructionSprite(): ConstructionSprite {
        return "HOUSE"
    }
    abstract getHeight(): number
    abstract getWidth(): number
    abstract update(): void
    abstract spawnUnit(unitType: UnitType): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit | void
    getCapacity(): number {
        return 0
    }
    /** How many units it takes orders for at a time. */
    getQueueLimit(): number {
        return 0
    }
    getSpawnableUnitTypes(): readonly UnitType[] {
        return []
    }
    /** The capacity of the faction that this kind of building adds to. */
    protected getCapacityPool(_state: GameState): Capacity | undefined {
        return undefined
    }
    /** Adds the building's capacity to its faction's once it is there and finished, and takes it away again. */
    private countCapacity(counted: boolean){
        if(this.capacityCounted === counted) return
        this.capacityCounted = counted
        const state = (this.scene as GameScene).gameStateOf(this.factionId)
        const pool = state && this.getCapacityPool(state)
        if(pool) pool.max += counted ? this.getCapacity() : -this.getCapacity()
    }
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
        this.countCapacity(true)
    }

    // ---------------------------------------------------------------- construction
    isBuilt(): boolean {
        return this.built
    }
    /** Draws the construction or the finished building; only the picture changes (see getConstructionTexture). */
    private showConstruction(){
        const spritesheet = this.getDefaultSpritesheet()
        this.stop()
        if(this.built) {
            this.setFrame(this.scene.textures.getFrame(spritesheet.key, 0), false, false)
            this.playIdle()
            return
        }
        const texture = getConstructionTexture(this.scene, spritesheet, this.getConstructionSprite())
        this.setFrame(this.scene.textures.getFrame(texture), false, false)
    }
    /** The building takes `seconds` to be finished. Until then it trains nobody, shelters nobody and adds no
     * capacity, and it can be destroyed like any other. */
    startConstruction(seconds: number){
        this.built = false
        this.countCapacity(false)
        this.showConstruction()
        const steps = Math.max(1, Math.round(seconds * 1000 / BUILD_STEP))
        const hpAfter = (step: number) => Math.round(this.getMaxHp() * (FOUNDATION + (1 - FOUNDATION) * step / steps))
        this.hp = hpAfter(0)
        this.updateHpBar()
        let step = 0
        this.construction = this.scene.time.addEvent({
            delay: BUILD_STEP,
            repeat: steps - 1,
            callback: () => {
                step++
                this.hp += hpAfter(step) - hpAfter(step - 1)
                this.updateHpBar()
                if(step < steps) return
                this.built = true
                this.countCapacity(true)
                this.showConstruction()
            }
        })
    }

    // ---------------------------------------------------------------- training
    /** Takes an order for a unit: it is paid for and takes its capacity now, and comes out once it is trained. */
    trainUnit(unitType: UnitType): TrainingRefusal | "OK" {
        const scene = this.scene as GameScene
        const state = scene.gameStateOf(this.factionId)
        if(!state || !this.getSpawnableUnitTypes().includes(unitType)) return "CANT_TRAIN"
        if(!this.built) return "UNBUILT"
        if(this.training.length >= this.getQueueLimit()) return "QUEUE"
        if(unitType === "BOAT" && !this.findWater()) return "WATER"
        const message = state.canSpawn(unitType)
        if(message !== "OK") return message
        state.reserveUnit(unitType)
        state.takeCapacity(unitType)
        this.training.push({ unitType, started: 0, duration: UNIT_PROPERTIES[unitType].TRAIN_TIME * 1000 })
        if(this.training.length === 1) this.trainNext()
        return "OK"
    }
    private trainNext(){
        const [job] = this.training
        if(!job) return
        job.started = this.scene.time.now
        this.trainer = this.scene.time.delayedCall(job.duration, () => {
            this.training.shift()
            // The unit takes its capacity itself from now on.
            ;(this.scene as GameScene).gameStateOf(this.factionId)?.returnCapacity(job.unitType)
            this.releaseUnit(job.unitType)
            this.trainNext()
        })
    }
    /** The unit in training, how far it is (0 to 1), and how many wait behind it. */
    getTraining(): { unitType: UnitType, progress: number, waiting: number } | undefined {
        const [job] = this.training
        if(!job) return undefined
        const progress = Phaser.Math.Clamp((this.scene.time.now - job.started) / job.duration, 0, 1)
        return { unitType: job.unitType, progress, waiting: this.training.length - 1 }
    }
    /** The place on the water where this building launches its boats. */
    private findWater(){
        return (this.scene as GameScene).gameMap.nearestStand(this.x, this.y + this.getHeight() / 2, "water", LAUNCH_RANGE)
    }
    /** Where a new unit goes: in front of the building, but not into a gap between trees and buildings with no way on to
     * the castle. */
    private findExit(unit: Unit): { x: number, y: number } {
        const exit = this.getNearPosition(unit.body!.halfHeight + 5)
        const { gameMap } = this.scene as GameScene
        const layer = unit.getMovementLayer(), castle = (this.scene as GameScene).nearestCastle(unit)
        if(!layer || !castle) return exit
        const open = gameMap.nearestWithWayTo(exit.x, exit.y, castle.x, castle.y + castle.getHeight() / 2, layer)
        return open && Phaser.Math.Distance.Between(open.x, open.y, this.x, this.y) <= EXIT_RANGE ? open : exit
    }
    private releaseUnit(unitType: UnitType): Unit {
        const unit = this.createUnit(unitType)
        const water = unitType === "BOAT" ? this.findWater() : undefined
        if(water) {
            unit.setPosition(water.x, water.y)
            unit.altitudeLevel = 0
            return unit
        }
        const {x, y} = this.findExit(unit)
        unit.orderMove(x, y)
        return unit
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
    /** Makes a unit at once, for what it costs. Orders of players go through trainUnit. */
    protected trySpawnUnit(
        unitType: UnitType,
        properties: BuildingProperty
    ): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit {
        if(!properties.CAN_SPAWN.includes(unitType))
            throw new Error("Invalid Unit Type")

        const gameState = (this.scene as GameScene).gameStateOf(this.factionId)
        const message = gameState?.canSpawn(unitType) ?? "OK"
        if(message != "OK") return message

        gameState?.reserveUnit(unitType)
        return this.releaseUnit(unitType)
    }
    destroy(fromScene?: boolean){
        if(this.scene){
            this.countCapacity(false)
            this.construction?.remove()
            this.trainer?.remove()
            const state = (this.scene as GameScene).gameStateOf(this.factionId)
            for(const { unitType } of this.training) state?.returnCapacity(unitType)
            this.training = []
        }
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
    public onClick(_target: Entity): void {
    }
}
