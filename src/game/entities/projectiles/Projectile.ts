import * as Phaser from "phaser"
import { SpritesheetConfig } from "../../types/configs"
import { GameScene } from "../../scenes/GameScene"
import { Unit } from "../units/Unit"
import { Entity } from "../Entity"

export abstract class Projectile extends Phaser.Physics.Arcade.Sprite{
    abstract getDefaultSpritesheet(): SpritesheetConfig
    abstract update() : void;

    constructor(
        scence: Phaser.Scene, 
        public shooter: Unit, 
        x: number, 
        y: number, 
        public factionId: number, 
        public target: Entity | undefined = undefined, texture = ""
    ){
        super(scence, x, y, texture)
        this.factionId = factionId
    }

    init(){
        const spritesheet = this.getDefaultSpritesheet()
        const gameScene = this.scene as GameScene

        gameScene.gamePhysics.addProjectile(this)
        gameScene.add.existing(this)
        gameScene.physics.add.existing(this)

        this.setTexture(spritesheet.key)
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
    }
}