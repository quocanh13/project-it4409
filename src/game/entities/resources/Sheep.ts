import * as Phaser from "phaser"
import { Resource } from "./Resource";
import { SHEEP_PROPERTY } from "../../configs/properties/resource";
import { SHEEP_IDLE_SPRITESHEET } from "../../configs/spritesheets/resources/sheep";
import { SHEEP_ANIMATIONS } from "../../configs/animations/resources/sheep";
import { GameScene } from "../../scenes/GameScene";
import { SHEEP_HP_BAR } from "../../ui/hp_bar/config/resources";

export class Sheep extends Resource{
    readonly resourceType = 'meat'
    protected hp: number = SHEEP_PROPERTY.MAX_HP
    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number){
        const spritesheet = SHEEP_IDLE_SPRITESHEET
        super(scene, x, y, altitudeLevel, spritesheet.key)

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.gamePhysics.addResource(this)

        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(SHEEP_ANIMATIONS.IDLE)
    }

    getMaxHp(): number {
        return SHEEP_PROPERTY.MAX_HP
    }
    getHeight(): number {
        return SHEEP_IDLE_SPRITESHEET.size.height*SHEEP_IDLE_SPRITESHEET.scale
    }
    getWidth(): number {
        return SHEEP_IDLE_SPRITESHEET.size.width*SHEEP_IDLE_SPRITESHEET.scale
    }
    getResourceQuantity(): number {
        return SHEEP_PROPERTY.MEAT
    }
    getMaxResourceQuantity(): number {
        return SHEEP_PROPERTY.MEAT
    }
    getRemainResourceQuantity(): number {
        return SHEEP_PROPERTY.MEAT
    }
    protected getHpBarTopDistanceRatio(): number {
        return SHEEP_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return SHEEP_HP_BAR
    }
    idle(){
        this.play(SHEEP_ANIMATIONS.IDLE)
    }
    move(){
        this.play(SHEEP_ANIMATIONS.MOVE)
    }
    grass(){
        this.play(SHEEP_ANIMATIONS.GRASS)
    }
}
