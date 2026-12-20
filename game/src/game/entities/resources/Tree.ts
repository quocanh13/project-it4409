import * as Phaser from "phaser"
import { Resource } from "./Resource";
import { TREE_PROPERTY } from "../../configs/properties/resource";
import { STUMP_SPRITESHEETS, TREE_SPRITESHEETS } from "../../configs/spritesheets/resources/tree";
import { STUMP_ANIMATIONS, TREE_ANIMATIONS } from "../../configs/animations/resources/tree";
import { GameScene } from "../../scenes/GameScene";
import { TREE_HP_BAR } from "../../ui/hp_bar/config/resources";
import { deterministicInt } from "../../utils/random";
import { Unit } from "../units/Unit";

export class Tree extends Resource{
    protected hp: number
    protected checkpoint: number
    private variant: number

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        variant: number
    ){
        const spritesheet = TREE_SPRITESHEETS[variant]
        super(scene, x, y, altitudeLevel, spritesheet.key, false)

        this.variant = variant

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.gamePhysics.addResource(this)

        this.checkpoint = this.hp = TREE_PROPERTY[variant].MAX_HP
        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(TREE_ANIMATIONS[variant])

        this.createHpBar()
    }

    getMaxHp(): number {
        return TREE_PROPERTY[this.variant].MAX_HP
    }
    getHeight(): number {
        return this.spritesheet.size.height*this.spritesheet.scale
    }
    getWidth(): number {
        return this.spritesheet.size.width*this.spritesheet.scale
    }
    getResourceQuantity(): number {
        return TREE_PROPERTY[this.variant].WOOD
    }
    getMaxResourceQuantity(): number {
        const prop = TREE_PROPERTY[this.variant]
        return Math.round(prop.MAX_HP / prop.HP_DIFF * prop.WOOD)
    }
    getRemainResourceQuantity(): number {
        const prop = TREE_PROPERTY[this.variant]
        return Math.round(this.hp / prop.HP_DIFF * prop.WOOD)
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
        // Something was built here meanwhile: it stays a stump until that is gone.
        if((this.scene as GameScene).gameMap.isUnderBuilding(this)){
            this.stump()
            this.restoreLater()
            return
        }
        this.idle()
        this.active = true
        this.hp = this.checkpoint = TREE_PROPERTY[this.variant].MAX_HP
        this.createHpBar()
        this.updateHpBar()
    }
    takeDamage(attacker: Unit): boolean {
        this.hp -= attacker.getDamage()
        this.updateHpBar()
        if(this.hp <= 0){
            this.destroy()
            return true
        } else {
            if(this.checkpoint - this.hp >= TREE_PROPERTY[this.variant].HP_DIFF){
                this.checkpoint = this.hp
                return true
            }
        }
        return false
    }
    destroy(_fromScene?: boolean): void {
        this.stump()
        this.active = false
        this.hpBar.destroy()
        this.restoreLater()
    }
    private restoreLater(): void {
        setTimeout(()=>{this.restore()}, deterministicInt(3*60*1000, 5*60*1000, `tree:${this.x}:${this.y}`))
    }
}
