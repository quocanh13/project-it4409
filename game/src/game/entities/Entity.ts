import * as Phaser from "phaser"
import { SmallBar } from "../ui/hp_bar/SmallBar"
import { SMALL_BAR_BASE_SPRITESHEETS } from "../configs/spritesheets/ui/small_bar"
import { Unit } from "./units/Unit"
import { GameScene } from "../scenes/GameScene"

let nextNetworkId = 1
export function reserveNetworkId(id: number): void { nextNetworkId = Math.max(nextNetworkId, id + 1) }

export abstract class Entity extends Phaser.Physics.Arcade.Sprite{
    networkId = nextNetworkId++
    networkControlled = false
    networkTarget?: { x: number, y: number }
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
        this.on(
            'pointerdown',
            (
                _pointer: Phaser.Input.Pointer,
                _localX: number,
                _localY: number,
                event: Phaser.Types.Input.EventData
            ) => {
                // Only the left button starts a selection/action gesture on an entity. Right clicks
                // (cancel the selection) and middle drags (pan the camera) must reach the scene.
                if (_pointer.button !== 0) return
                event.stopPropagation();
                const gameScene = scene as GameScene;
                gameScene.gameController.handleEntityPointerDown(this, _pointer);
            }
        );
        if(isCreateHpBar) this.createHpBar()
    }

    abstract getMaxHp(): number
    abstract takeDamage(enemy: Unit): boolean
    abstract getHeight(): number
    abstract getWidth(): number
    getHp(): number {
        return this.hp
    }
    applyNetworkHp(hp: number): void {
        this.hp = Math.max(0, Math.min(hp, this.getMaxHp()))
        this.updateHpBar()
        if (this.hp <= 0) this.destroy()
    }
    applyNetworkDamage(damage: number): void {
        if (Number.isFinite(damage) && damage > 0) this.applyNetworkHp(this.hp - damage)
    }
    update(){
        this.syncHpBarPosition()
    }
    private syncHpBarPosition(){
        if (!this.hpBar) return
        this.hpBar.setPosition(this.x - this.getHpBarLeftDistance(), this.y - this.getHpBarTopDistanceRatio()*this.getHeight())
    }

    protected getHpBarTopDistanceRatio(){
        return 0.65
    }
    protected getHpBarScale(){
        return { scaleX: 1, scaleY: 1 }
    }
    protected getHpBarLeftDistance(){
        const { scaleX } = this.getHpBarScale()
        // SmallBar takes its x as the centre of the left cap.
        return SMALL_BAR_BASE_SPRITESHEETS.size.width * (1 + scaleX) * SMALL_BAR_BASE_SPRITESHEETS.scale / 2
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
        // Resources can be moved to their final map cell after their HP bar is created.
        this.syncHpBarPosition()
        this.hpBar?.setVisible(true)
    }
    hideHpBar(){
        this.hpBar?.setVisible(false)
    }
    protected updateHpBar(){
        const p = this.hp/this.getMaxHp()
        this.hpBar?.setFill(p)
    }
    destroy(fromScene?: boolean){
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
}
