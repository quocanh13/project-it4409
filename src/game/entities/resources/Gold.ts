import * as Phaser from "phaser"
import { Resource } from "./Resource";
import { GOLD_PROPERTY } from "../../configs/properties/resource";
import { GOLD_STONE_SPRITESHEETS } from "../../configs/spritesheets/resources/gold_stone";
import { GOLD_STONE_ANIMATIONS } from "../../configs/animations/resources/gold_stone";
import { GameScene } from "../../scenes/GameScene";
import { Unit } from "../units/Unit";

const HP_BAR_TOP_RATIO = [1.0, 1.0, 1.2, 1.2, 0.65, 0.65]
const HP_BAR_WIDTH = [0.7, 0.7, 0.7, 0.8, 1, 1.1]

export class Gold extends Resource{
    protected hp: number
    protected checkpoint: number
    private variant: number

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        variant: number
    ){
        const spritesheet = GOLD_STONE_SPRITESHEETS[variant]
        super(scene, x, y, spritesheet.key, false)

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.variant = variant
        this.checkpoint = this.hp = GOLD_PROPERTY[variant].MAX_HP
        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(GOLD_STONE_ANIMATIONS[variant])

        this.createHpBar()
    }

    getMaxHp(): number {
        return GOLD_PROPERTY[this.variant].MAX_HP
    }
    getHeight(): number {
        return this.spritesheet.size.height*this.spritesheet.scale
    }
    getWidth(): number {
        return this.spritesheet.size.width*this.spritesheet.scale
    }
    getResource(): number {
        return GOLD_PROPERTY[this.variant].GOLD
    }
    protected getHpBarTopDistanceRatio(): number {
        return HP_BAR_TOP_RATIO[this.variant]
    }
    protected getHpBarWidth(): number {
        return this.displayWidth*HP_BAR_WIDTH[this.variant]
    }
    private get spritesheet() {
        return GOLD_STONE_SPRITESHEETS[this.variant]
    }

    idle(){
        this.play(GOLD_STONE_ANIMATIONS[this.variant])
    }

    takeDamage(attacker: Unit): boolean {
        this.hp -= attacker.getDamage()
        this.updateHpBar()
        if(this.hp <= 0){
            this.destroy()
            return true
        } else {
            if(this.checkpoint - this.hp >= GOLD_PROPERTY[this.variant].HP_DIFF){
                this.checkpoint = this.hp
                return true
            }
        }
        return false
    }
    destroy(_fromScene?: boolean): void {
        this.active = false
        this.hpBar.destroy()
        super.destroy()
    }
}
