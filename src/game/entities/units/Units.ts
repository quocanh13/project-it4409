import * as Phaser from "phaser"
import { GameScene } from "../../scenes/GameScene"
import { SmallBar } from "../../ui/SmallBar"
import { SMALL_BAR_BASE_SPRITESHEETS } from "../../configs/spritesheets/ui/small_bar"

export abstract class Unit extends Phaser.Physics.Arcade.Sprite{
    protected abstract hp: number
    abstract moveTo(x: number, y: number): void
    abstract useAbility(target: Unit): void
    private hpBar!: SmallBar

    protected isTargetInRange(
        target: Unit,
        range: number
    ): boolean {
        const selfCenter = this.getCenter()
        const targetCenter = target.getCenter()

        return Phaser.Math.Distance.Between(
            selfCenter.x,
            selfCenter.y,
            targetCenter.x,
            targetCenter.y
        ) <= range
    }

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
                gameScene.handleUnitClick(this);
            }
        );
        this.hpBar = new SmallBar(scene, x - SMALL_BAR_BASE_SPRITESHEETS.size.width/2, y - 0.4*this.getHeight())
    }

    abstract getDamage(): number
    abstract getMaxHp(): number
    abstract takeDamage(enemy: Unit): void
    abstract getHeight(): number
    abstract getWidth(): number
    updateHpBar(){
        const p = this.hp/this.getMaxHp()
        this.hpBar.setFill(p)
    }
    takeHealing(healedHp: number){
        this.hp = Math.min(this.hp + healedHp, this.getMaxHp())
        this.updateHpBar()
    }
    update(){
        this.hpBar.setPosition(this.x - SMALL_BAR_BASE_SPRITESHEETS.size.width/2, this.y - 0.4*this.getHeight())
    }
    destroy(fromScene?: boolean){
        this.hpBar?.destroy()
        super.destroy(fromScene)
    }
}