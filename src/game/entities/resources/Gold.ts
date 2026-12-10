import * as Phaser from "phaser"
import { Resource } from "./Resource";
import { GOLD_PROPERTY } from "../../configs/properties/resource";
import { GOLD_STONE_SPRITESHEETS } from "../../configs/spritesheets/resources/gold_stone";
import { GOLD_STONE_ANIMATIONS } from "../../configs/animations/resources/gold_stone";
import { GameScene } from "../../scenes/GameScene";
import { Unit } from "../units/Unit";
import { GOLD_HP_BAR } from "../../ui/hp_bar/config/resources";

export class Gold extends Resource{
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
        const spritesheet = GOLD_STONE_SPRITESHEETS[variant]
        super(scene, x, y, altitudeLevel, spritesheet.key, false)

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.gamePhysics.addResource(this)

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
    getResourceQuantity(): number {
        return GOLD_PROPERTY[this.variant].GOLD
    }
    getMaxResourceQuantity(): number {
        const prop = GOLD_PROPERTY[this.variant]
        return Math.round(prop.MAX_HP / prop.HP_DIFF * prop.GOLD)
    }
    getRemainResourceQuantity(): number {
        const prop = GOLD_PROPERTY[this.variant]
        return Math.round(this.hp / prop.HP_DIFF * prop.GOLD)
    }
    protected getHpBarTopDistanceRatio(): number {
        return GOLD_HP_BAR[this.variant].topDistanceRatio
    }
    protected getHpBarScale() {
        return GOLD_HP_BAR[this.variant]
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
