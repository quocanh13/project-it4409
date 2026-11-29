import * as Phaser from "phaser"
import { SmallBar } from "../ui/hp_bar/SmallBar"
import { SMALL_BAR_BASE_SPRITESHEETS } from "../configs/spritesheets/ui/small_bar"
import { Unit } from "./units/Unit"
import { FOG } from "../configs/game"

export abstract class Entity extends Phaser.Physics.Arcade.Sprite{
    protected abstract hp: number
    protected hpBar!: SmallBar
    public abstract onClick(target: Entity): void
    

    constructor(
        scene: Phaser.Scene, 
        x: number, 
        y: number, 
        public altitudeLevel: number,
        texture: string, 
        isCreateHpBar = true
    ){
        super(scene, x, y, texture)
        this.setInteractive({ pixelPerfect: true, alphaTolerance: 1 })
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
    /** How far (cells of the fog of war) this entity sees for its faction. */
    getSightRange(): number {
        return FOG.SIGHT.UNIT
    }
    /** Draws the entity, or hides it (and its HP bar) from a player who does not see it. */
    setSeen(seen: boolean){
        this.setVisible(seen)
        this.hpBar?.setAlpha(seen ? 1 : 0)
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
    destroy(fromScene?: boolean){
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
}