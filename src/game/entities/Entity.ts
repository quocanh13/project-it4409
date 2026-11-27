import * as Phaser from "phaser"
import { SmallBar } from "../ui/SmallBar"
import { SMALL_BAR_BASE_SPRITESHEETS } from "../configs/spritesheets/ui/small_bar"
import { Unit } from "./units/Units"
import { GameScene } from "../scenes/GameScene"

export abstract class Entity extends Phaser.Physics.Arcade.Sprite{
    protected abstract hp: number
    protected hpBar!: SmallBar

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
                event.stopPropagation();

                const gameScene = scene as GameScene;
                if (pointer.button === 2) {
                    gameScene.handleEntityRightClick(this, pointer);
                } else if (pointer.button === 0) {
                    gameScene.handleEntityClick(this, pointer);
                }
            }
        );
        if(isCreateHpBar) this.createHpBar()
    }

    abstract getMaxHp(): number
    getCurrentHp(): number {
        return Math.max(0, this.hp)
    }
    abstract takeDamage(enemy: Unit): boolean
    abstract getHeight(): number
    abstract getWidth(): number
    abstract update(): void

    protected getHpBarTopDistanceRatio(){
        return 0.65
    }
    protected getHpBarWidth(){
        return SMALL_BAR_BASE_SPRITESHEETS.size.width
    }
    protected createHpBar(){
        const hpBarWidth = this.getHpBarWidth()
        const d = (SMALL_BAR_BASE_SPRITESHEETS.size.width + hpBarWidth)*SMALL_BAR_BASE_SPRITESHEETS.scale/2
        this.hpBar = new SmallBar(this.scene, this.x - d, this.y - this.getHpBarTopDistanceRatio()*this.getHeight(), hpBarWidth)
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
