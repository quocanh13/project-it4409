import * as Phaser from "phaser"
import { SpritesheetConfig } from "../../types/configs"
import { GameScene } from "../../scenes/GameScene"

export abstract class Projectile extends Phaser.Physics.Arcade.Sprite{
    public factionId: number

    abstract getDefaultSpritesheet(): SpritesheetConfig
    abstract update() : void;

    constructor(scence: Phaser.Scene, x: number, y: number, factionId: number, texture = ""){
        super(scence, x, y, texture)
        this.factionId = factionId
    }

    init(){
        const spritesheet = this.getDefaultSpritesheet()
        const gameScene = this.scene as GameScene

        gameScene.projectiles.add(this)
        gameScene.add.existing(this)
        gameScene.physics.add.existing(this)

        this.setTexture(spritesheet.key)
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
    }
}