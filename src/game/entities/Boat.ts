import * as Phaser from "phaser";
import { BOAT_IDLE_SPRITESHEET } from "../configs/spritesheets/boat";
import { BOAT_IDLE_ANIMATION } from "../configs/animations/boat";
import { DEPTH } from "../configs/game";
import { OnBoatPostion } from "../types/boat";
import { CombatEntity } from "./CombatEntity";
import { Entity } from "./Entity";
import { Unit } from "./units/Unit";

const BOAT_MAX_HP = 1000

export class Boat extends CombatEntity{
    protected hp: number = this.getMaxHp()
    formationTier = 5
    private availablePositions: OnBoatPostion[] = []
    private unitsOnBoat: Unit[] = []

    constructor(
        scene: Phaser.Scene,
        public x: number,
        public y: number,
        public altitudeLevel: number,
        public factionId: number
    ){
        super(scene, x, y, altitudeLevel, BOAT_IDLE_SPRITESHEET.key, true);
        this.setDepth(DEPTH.UNIT + 1)
        this.availablePositions = [
            {
                x: this.x - this.getWidth()*0.25,
                y: this.y - this.getHeight()*0.125,
                depth: this.depth + 1,
                position: 1
            },
            {
                x: this.x - this.getWidth()*0.15,
                y: this.y - this.getHeight()*0.125,
                depth: this.depth + 1,
                position: 1
            },
            {
                x: this.x,
                y: this.y - this.getHeight()*0.125,
                depth: this.depth + 1,
                position: 1
            },
            {
                x: this.x + this.getWidth()*0.15,
                y: this.y - this.getHeight()*0.125,
                depth: this.depth + 1,
                position: 1
            },
            {
                x: this.x + this.getWidth()*0.3,
                y: this.y - this.getHeight()*0.125,
                depth: this.depth + 1,
                position: 1
            },
            {
                x: this.x - this.getWidth()*0.25,
                y: this.y + this.getHeight()*0.125,
                depth: this.depth + 1,
                position: 1
            },
            {
                x: this.x - this.getWidth()*0.15,
                y: this.y + this.getHeight()*0.125,
                depth: this.depth + 1,
                position: 1
            },
            {
                x: this.x,
                y: this.y + this.getHeight()*0.125,
                depth: this.depth + 1,
                position: 1
            },
            {
                x: this.x + this.getWidth()*0.15,
                y: this.y + this.getHeight()*0.125,
                depth: this.depth + 1,
                position: 1
            },
            {
                x: this.x + this.getWidth()*0.3,
                y: this.y + this.getHeight()*0.125,
                depth: this.depth + 1,
                position: 1
            }
        ]
        this.init()
    }

    init(){
        this.setTexture(BOAT_IDLE_SPRITESHEET.key, 0)

        this.scene.add.existing(this)
        this.scene.physics.add.existing(this)

        this.setSize(BOAT_IDLE_SPRITESHEET.size.width, BOAT_IDLE_SPRITESHEET.size.height)
        this.setScale(BOAT_IDLE_SPRITESHEET.scale)
        this.setDepth(DEPTH.UNIT)
        this.play(BOAT_IDLE_ANIMATION.key, true)
    }

    getMaxHp(): number {
        return BOAT_MAX_HP
    }

    getHeight(): number {
        return BOAT_IDLE_SPRITESHEET.size.height * BOAT_IDLE_SPRITESHEET.scale
    }

    getWidth(): number {
        return BOAT_IDLE_SPRITESHEET.size.width * BOAT_IDLE_SPRITESHEET.scale
    }

    takeDamage(enemy: Unit): boolean {
        this.hp -= enemy.getDamage()
        this.updateHpBar()
        if(this.hp <= 0){
            this.destroy()
            return true
        }
        return false
    }

    onClick(_target: Entity): void {
    }

    addUnit(unit: Unit): void {
        if(!this.unitsOnBoat.includes(unit))
            this.unitsOnBoat.push(unit)
    }

    removeUnit(unit: Unit): void {
        this.unitsOnBoat = this.unitsOnBoat.filter(occupant => occupant !== unit)
    }

    canGetOnTower(): boolean{
        return this.availablePositions.length > 0
    }

    returnPosition(position: OnBoatPostion){
        this.availablePositions.push(position)
    }

    getOnBoat(): OnBoatPostion | undefined {
        console.log(this.availablePositions)
        if(this.availablePositions.length == 0) return undefined
        const position = this.availablePositions[this.availablePositions.length - 1]
        this.availablePositions = this.availablePositions.slice(0, -1)
        return position
    }
    
}