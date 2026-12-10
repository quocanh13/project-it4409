import * as Phaser from "phaser"
import { Resource } from "./Resource";
import { PIG_PROPERTY } from "../../configs/properties/resource";
import { PIG_IDLE_SPRITESHEET } from "../../configs/spritesheets/resources/pig";
import { PIG_ANIMATIONS } from "../../configs/animations/resources/pig";
import { GameScene } from "../../scenes/GameScene";
import { PIG_HP_BAR } from "../../ui/hp_bar/config/resources";

export class Pig extends Resource{
    protected hp: number = PIG_PROPERTY.MAX_HP
    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number){
        const spritesheet = PIG_IDLE_SPRITESHEET
        super(scene, x, y, altitudeLevel, spritesheet.key)

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.gamePhysics.addResource(this)

        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(PIG_ANIMATIONS.IDLE)
    }

    getMaxHp(): number {
        return PIG_PROPERTY.MAX_HP
    }
    getHeight(): number {
        return PIG_IDLE_SPRITESHEET.size.height*PIG_IDLE_SPRITESHEET.scale
    }
    getWidth(): number {
        return PIG_IDLE_SPRITESHEET.size.width*PIG_IDLE_SPRITESHEET.scale
    }
    getResourceQuantity(): number {
        return PIG_PROPERTY.MEAT
    }
    getMaxResourceQuantity(): number {
        return PIG_PROPERTY.MEAT
    }
    getRemainResourceQuantity(): number {
        return PIG_PROPERTY.MEAT
    }
    protected getHpBarTopDistanceRatio(): number {
        return PIG_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return PIG_HP_BAR
    }
    idle(){
        this.play(PIG_ANIMATIONS.IDLE)
    }
    move(){
        this.play(PIG_ANIMATIONS.MOVE)
    }
}
