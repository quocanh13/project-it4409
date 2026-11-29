import * as Phaser from "phaser"
import { Unit } from "../units/Unit"
import { SpritesheetConfig } from "../../types/configs"
import { CombatEntity } from "../CombatEntity"
import { UnitType } from "../../types/units"
import { GameScene } from "../../scenes/GameScene"
import { DEPTH, FOG } from "../../configs/game"
import { Entity } from "../Entity"
import { randomInt } from "../../utils/random"
import { getOpaqueBounds } from "../opaqueBounds"
import { WorldRect } from "../../pathfinding/NavMap"

/** The part of a building units walk around, as shares of its drawn width and height (from the bottom). */
const FOOTPRINT = { width: 0.9, height: 0.45 }
/** Room (px) kept between the footprint and a passing unit, which is wider than the point on its path. */
const FOOTPRINT_PADDING = 8

export abstract class Building extends CombatEntity{
    public factionId: number
    formationTier = 5
    protected hp: number = this.getMaxHp()
    /** Handle of the obstacle of this building on the navigation map. Declared only: init() runs inside
     * the constructors, and a field initializer of a subclass chain must not reset it. */
    private declare obstacle?: number[]

    abstract getDefaultSpritesheet(): SpritesheetConfig
    abstract getHeight(): number
    abstract getWidth(): number
    abstract update(): void
    abstract spawnUnit(unitType: UnitType): Unit | void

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

    getSightRange(): number {
        return FOG.SIGHT.BUILDING
    }

    playIdle(): void {}

    getNearPosition() : {x: number, y: number}{
        const random = randomInt(-3, 3)
        const x = this.x + this.body!.halfWidth/3*random
        const y = this.y + this.body!.halfHeight*1.1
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
        this.obstacle = (this.scene as GameScene).navigation?.addObstacle(this.getFootprint())
    }
    /** World rectangle of the base of the building. */
    getFootprint(): WorldRect {
        const art = getOpaqueBounds(this.scene, this.texture.key, this.frame.name)
        const centre = this.x - this.displayWidth * this.originX + (art.left + art.right) / 2 * this.scaleX
        const bottom = this.y - this.displayHeight * this.originY + art.bottom * this.scaleY
        const halfWidth = (art.right - art.left) * this.scaleX * FOOTPRINT.width / 2 + FOOTPRINT_PADDING
        return {
            left: centre - halfWidth,
            right: centre + halfWidth,
            top: bottom - (art.bottom - art.top) * this.scaleY * FOOTPRINT.height - FOOTPRINT_PADDING,
            bottom: bottom + FOOTPRINT_PADDING
        }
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
        if(this.obstacle) (this.scene as GameScene | undefined)?.navigation?.removeObstacle(this.obstacle)
        this.obstacle = undefined
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
    public onClick(target: Entity): void {
    }
}