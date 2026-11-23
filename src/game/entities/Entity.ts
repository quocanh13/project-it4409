import * as Phaser from "phaser"
import { SmallBar } from "../ui/hp_bar/SmallBar"
import { SMALL_BAR_BASE_SPRITESHEETS } from "../configs/spritesheets/ui/small_bar"
import { Unit } from "./units/Unit"
import { GameScene } from "../scenes/GameScene"
import { WorldRect } from "../terrains/GameMap"
import { getOpaqueBounds } from "./opaqueBounds"

export abstract class Entity extends Phaser.Physics.Arcade.Sprite{
    protected abstract hp: number
    protected hpBar!: SmallBar
    /** Map cells this entity blocks, from blockMap(). */
    private blockedCells?: number[]

    constructor(scene: Phaser.Scene, x: number, y: number, texture: string, isCreateHpBar = true){
        super(scene, x, y, texture)
        this.setInteractive({ pixelPerfect: true, alphaTolerance: 1 })
        this.on(
            'pointerdown',
            (
                pointer: Phaser.Input.Pointer,
                _localX: number,
                _localY: number,
                event: Phaser.Types.Input.EventData
            ) => {
                // A right click on an entity is an order (attack it), handled by the army tester.
                if (pointer.rightButtonDown()) return
                event.stopPropagation();

                const gameScene = scene as GameScene;
                gameScene.gameController.handleEntityClick(this);
            }
        );
        if(isCreateHpBar) this.createHpBar()
    }

    abstract getMaxHp(): number
    abstract takeDamage(enemy: Unit): boolean
    abstract getHeight(): number
    abstract getWidth(): number
    update(){
        this.hpBar.setPosition(
            this.x - this.getHpBarLeftDistance(),
            this.y - this.getHpBarTopDistanceRatio()*this.getHeight()
        )
    }

    protected getHpBarTopDistanceRatio(){
        return 0.65
    }
    protected getHpBarScale(){
        return { scaleX: 1, scaleY: 1 }
    }
    protected getHpBarLeftDistance(){
        const { scaleX } = this.getHpBarScale()
        return (SMALL_BAR_BASE_SPRITESHEETS.size.width*(1 + scaleX))*SMALL_BAR_BASE_SPRITESHEETS.scale/2
    }
    protected createHpBar(){
        const { scaleX, scaleY } = this.getHpBarScale()
        this.hpBar = new SmallBar(
            this.scene,
            this.x - this.getHpBarLeftDistance(),
            this.y - this.getHpBarTopDistanceRatio()*this.getHeight(),
            scaleX,
            scaleY
        )
        this.hpBar.setVisible(false)
    }
    showHpBar(){
        this.hpBar.setVisible(true)
    }
    hideHpBar(){
        this.hpBar.setVisible(false)
    }
    protected updateHpBar(){
        const p = this.hp/this.getMaxHp()
        this.hpBar.setFill(p)
    }
    /**
     * The part of the entity units have to walk around, in world pixels, such as the walls of a building
     * or the trunk of a tree. Null (the default) for entities units walk through, such as other units.
     */
    getFootprint(): WorldRect | null {
        return null
    }

    /**
     * A footprint at the bottom of what is drawn of the entity (the solid pixels of its sprite, without
     * the empty rows of the frame): `widthRatio` of the drawn width, `heightRatio` of the drawn height.
     */
    protected getBaseFootprint(widthRatio: number, heightRatio: number): WorldRect {
        const art = getOpaqueBounds(this.scene, this.texture.key, this.frame.name)
        const frameLeft = this.x - this.displayWidth * this.originX
        const frameTop = this.y - this.displayHeight * this.originY
        const artLeft = this.flipX ? this.frame.cutWidth - art.right : art.left
        const left = frameLeft + artLeft * this.scaleX
        const width = (art.right - art.left) * this.scaleX
        const bottom = frameTop + art.bottom * this.scaleY
        const height = (art.bottom - art.top) * this.scaleY
        const centre = left + width / 2
        return {
            left: centre - width * widthRatio / 2,
            right: centre + width * widthRatio / 2,
            top: bottom - height * heightRatio,
            bottom
        }
    }

    /** Marks the footprint on the map so that paths go around it. Call once the entity has its size. */
    protected blockMap(){
        const map = (this.scene as GameScene | undefined)?.map
        const footprint = this.getFootprint()
        if(!map || !footprint || this.blockedCells) return
        this.blockedCells = map.blockArea(footprint)
    }

    /** Frees the cells taken by blockMap(). */
    protected unblockMap(){
        const map = (this.scene as GameScene | undefined)?.map
        if(map && this.blockedCells) map.unblockCells(this.blockedCells)
        this.blockedCells = undefined
    }

    destroy(fromScene?: boolean){
        this.unblockMap()
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
}