import * as Phaser from "phaser"
import { GameScene } from "../../scenes/GameScene"

export abstract class Unit extends Phaser.Physics.Arcade.Sprite{
    protected abstract hp: number
    abstract update(): void
    abstract moveTo(x: number, y: number): void
    abstract useAbility(target: Unit): void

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
    }

    abstract getDamage(): number
    abstract getMaxHp(): number
    abstract takeDamage(enemy: Unit): void
    takeHealing(healedHp: number){
        this.hp = Math.min(this.hp + healedHp, this.getMaxHp())
    }
}