import * as Phaser from "phaser"
import { Resource } from "./Resource";
import { GOLD_PROPERTY } from "../../configs/properties/resource";
import { GOLD_STONE_SPRITESHEETS } from "../../configs/spritesheets/resources/gold_stone";
import { GOLD_STONE_ANIMATIONS } from "../../configs/animations/resources/gold_stone";
import { GameScene } from "../../scenes/GameScene";
import { Unit } from "../units/Unit";
import { GOLD_HP_BAR } from "../../ui/hp_bar/config/resources";
import { SCALE } from "../../configs/game";
import type { MapCell } from "../../types/maps";

export class Gold extends Resource{
    readonly resourceType = 'gold'
    protected hp: number
    protected checkpoint: number
    private variant: number

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        variant: number,
        private readonly mapCell?: MapCell
    ){
        const spritesheet = GOLD_STONE_SPRITESHEETS[variant]
        super(scene, x, y, spritesheet.key)

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.gamePhysics.addResource(this)

        this.variant = variant
        this.checkpoint = this.hp = GOLD_PROPERTY[variant].MAX_HP
        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(mapCell ? SCALE : spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(GOLD_STONE_ANIMATIONS[variant])

        if (mapCell) gameScene.map.restoreGoldCellOnDepletion(mapCell.x, mapCell.y)
        this.blockMap()
    }

    getFootprint() {
        if (this.mapCell) {
            const map = (this.scene as GameScene).map
            const { x, y } = map.cellToWorld(this.mapCell.x, this.mapCell.y)
            const half = map.cellSize / 2
            return { left: x - half, right: x + half, top: y - half, bottom: y + half }
        }
        return this.getBaseFootprint(0.85, 0.5)
    }

    getMaxHp(): number {
        return GOLD_PROPERTY[this.variant].MAX_HP
    }
    getHeight(): number {
        return this.spritesheet.size.height*this.scaleY
    }
    getWidth(): number {
        return this.spritesheet.size.width*this.scaleX
    }
    getResource(): number {
        return GOLD_PROPERTY[this.variant].GOLD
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
}
