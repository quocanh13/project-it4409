import * as Phaser from "phaser"
import { Resource } from "./Resource";
import { TREE_PROPERTY } from "../../configs/properties/resource";
import { STUMP_SPRITESHEETS, TREE_SPRITESHEETS } from "../../configs/spritesheets/resources/tree";
import { STUMP_ANIMATIONS, TREE_ANIMATIONS } from "../../configs/animations/resources/tree";
import { GameScene } from "../../scenes/GameScene";
import { TREE_HP_BAR } from "../../ui/hp_bar/config/resources";

export class Tree extends Resource{
    readonly resourceType = 'wood'
    protected hp: number = TREE_PROPERTY.MAX_HP
    private variant: number

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        variant: number,
        hasMapFootprint = false
    ){
        const spritesheet = TREE_SPRITESHEETS[variant]
        super(scene, x, y, spritesheet.key)

        this.variant = variant

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.gamePhysics.addResource(this)

        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(TREE_ANIMATIONS[variant])

        if (!hasMapFootprint) this.blockMap()
    }

    /** Only the trunk blocks (one cell); units walk under the leaves. The stump keeps blocking. */
    getFootprint() {
        return this.getBaseFootprint(0.15, 0.08)
    }

    getMaxHp(): number {
        return TREE_PROPERTY.MAX_HP
    }
    getHeight(): number {
        return this.spritesheet.size.height*this.spritesheet.scale
    }
    getWidth(): number {
        return this.spritesheet.size.width*this.spritesheet.scale
    }
    getResource(): number {
        return TREE_PROPERTY.WOOD
    }
    private get spritesheet() {
        return TREE_SPRITESHEETS[this.variant]
    }
    protected getHpBarTopDistanceRatio(): number {
        return TREE_HP_BAR[this.variant].topDistanceRatio
    }
    protected getHpBarScale() {
        return TREE_HP_BAR[this.variant]
    }

    idle(){
        this.play(TREE_ANIMATIONS[this.variant])
    }
    stump(){
        const spritesheet = STUMP_SPRITESHEETS[this.variant]
        this.setTexture(spritesheet.key)
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.play(STUMP_ANIMATIONS[this.variant])
    }
    restore(){
        const spritesheet = TREE_SPRITESHEETS[this.variant]
        this.setTexture(spritesheet.key)
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.idle()
        this.active = true
        this.hp = TREE_PROPERTY.MAX_HP
    }
    destroy(fromScene?: boolean): void {
        if (fromScene) {
            super.destroy(fromScene)
            return
        }
        if (!this.active) return
        this.stump()
        this.active = false
        this.hideHpBar()
        this.scene.time.delayedCall(2000, () => this.restore())
    }
}
