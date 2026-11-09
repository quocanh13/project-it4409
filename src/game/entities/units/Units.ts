import * as Phaser from "phaser"
import { GameScene } from "../../scenes/GameScene"

export abstract class Unit extends Phaser.Physics.Arcade.Sprite{
    protected abstract hp: number
    protected abstract speed: number
    protected abstract damage: number
    abstract update(): void
    abstract moveTo(x: number, y: number): void
    abstract useAbility(target: Unit): void

    protected isTargetInRange(
        target: Phaser.Physics.Arcade.Sprite,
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
}