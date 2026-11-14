import * as Phaser from "phaser"
import { Resource } from "./Resource";
import { TREE_PROPERTY } from "../../configs/properties/resource";
import { TREE_SPRITESHEET } from "../../configs/spritesheets/resources/tree";
import { TREE_ANIMATIONS } from "../../configs/animations/resources/tree";
import { GameScene } from "../../scenes/GameScene";

export class Tree extends Resource{
    protected hp: number = TREE_PROPERTY.MAX_HP
    constructor(scene: Phaser.Scene, x: number, y: number){
        const spritesheet = TREE_SPRITESHEET
        super(scene, x, y, spritesheet.key)

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(TREE_ANIMATIONS.IDLE)
    }

    getMaxHp(): number {
        return TREE_PROPERTY.MAX_HP
    }
    getHeight(): number {
        return TREE_SPRITESHEET.size.height*TREE_SPRITESHEET.scale
    }
    getWidth(): number {
        return TREE_SPRITESHEET.size.width*TREE_SPRITESHEET.scale
    }
    // getHpBarTopDistanceRatio(): number {
    //     return 0.9
    // }
    idle(){
        this.play(TREE_ANIMATIONS.IDLE)
    }
}