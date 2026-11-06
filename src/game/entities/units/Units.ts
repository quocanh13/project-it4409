import * as Phaser from "phaser"
import { GameScene } from "../../scenes/GameScene"

export abstract class Unit extends Phaser.Physics.Arcade.Sprite{
    protected abstract hp: number
    protected abstract speed: number
    protected abstract damage: number
    abstract update(): void
    abstract moveTo(x: number, y: number): void
    abstract useAbility(target: Unit): void

    constructor(scene: Phaser.Scene, x: number, y: number, texture: string  ){
        super(scene, x, y, texture)
        this.setInteractive();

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