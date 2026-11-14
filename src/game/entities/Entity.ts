import * as Phaser from "phaser"
import { SmallBar } from "../ui/SmallBar"
import { SMALL_BAR_BASE_SPRITESHEETS } from "../configs/spritesheets/ui/small_bar"
import { Unit } from "./units/Units"
import { GameScene } from "../scenes/GameScene"

export abstract class Entity extends Phaser.Physics.Arcade.Sprite{
    protected abstract hp: number
    protected hpBar!: SmallBar

    constructor(scene: Phaser.Scene, x: number, y: number, texture: string  ){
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
                event.stopPropagation();

                const gameScene = scene as GameScene;
                gameScene.handleEntityClick(this);
            }
        );
        const hpBarWidth = this.getHpBarWidth()
        const d = (SMALL_BAR_BASE_SPRITESHEETS.size.width + hpBarWidth)*SMALL_BAR_BASE_SPRITESHEETS.scale/2
        this.hpBar = new SmallBar(scene, x - d, y - this.getHpBarTopDistanceRatio()*this.getHeight(), hpBarWidth)
    }

    abstract getMaxHp(): number
    abstract takeDamage(enemy: Unit): void
    abstract getHeight(): number
    abstract getWidth(): number
    abstract update(): void

    getHpBarTopDistanceRatio(){
        return 0.65
    }
    getHpBarWidth(){
        return SMALL_BAR_BASE_SPRITESHEETS.size.width
    }
    updateHpBar(){
        const p = this.hp/this.getMaxHp()
        this.hpBar.setFill(p)
    }
    destroy(fromScene?: boolean){
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
}