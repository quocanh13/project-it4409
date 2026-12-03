import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { Unit } from "../Unit";
import { Building } from "../../buildings/Building";
import { Resource } from "../../resources/Resource";
import { CombatEntity } from "../../CombatEntity";
import { PathPoint } from "../../../terrains/GameMap";
import { GameScene } from "../../../scenes/GameScene";

export interface UnitState {
    enter(): void
    update(time?: number, delta?: number): void
    exit(): void
}

export class IdleState implements UnitState {
    constructor(private unit: Unit) {}
    enter(){ 
        this.unit.setVelocity(0, 0); 
        this.unit.playIdle() 
    }
    update(){}
    exit(){}
}

export class MoveState implements UnitState {
    private path: PathPoint[] 
    private pathIndex: number = 0

    constructor(
        private unit: Unit, 
        private x: number, 
        private y: number,
        private onMoveComplete: ((unit: Unit) => void) | undefined = undefined
    ) {}
    enter(){ 
        const gameScene = this.unit.scene as GameScene
        this.path = gameScene.gameMap.findPath(
            this.unit.x,
            this.unit.y,
            this.x,
            this.y
        )
        if(this.path.length == 0) return this.unit.changeToIdleState()
        this.unit.faceToward(this.path[0].x)
        this.unit.moveStraightTo(this.path[0].x, this.path[0].y) 
        console.log(this.path)
    }
    update(){
        const body = this.unit.body as Phaser.Physics.Arcade.Body
        const pathPoint = this.path[this.pathIndex]
        const distance = Phaser.Math.Distance.Between(body.center.x, body.center.y, pathPoint.x, pathPoint.y)

        if(distance <= 5){
            if(this.pathIndex == this.path.length - 1){
                if(this.onMoveComplete)
                    this.onMoveComplete(this.unit)
                else
                    this.unit.changeToIdleState()
            } else {
                this.pathIndex++
                this.unit.faceToward(this.path[this.pathIndex   ].x)
                this.unit.moveStraightTo(this.path[this.pathIndex   ].x, this.path[this.pathIndex  ].y) 
            }
        }
    }
    exit(): void {
        this.unit.setVelocity(0, 0)
    }
}

export abstract class UseAbilityState implements UnitState {
    constructor(
        protected unit: Unit, 
        protected target: Entity,
        protected isChaseTarget = false,
        protected isFindNewTarget = false
    ) {
    }

    getTarget(){
        return this.target
    }
    abstract enter(): void;
    abstract update(time?: number, delta?: number): void;
    abstract exit(): void;
}

export abstract class ApproachingTargetState implements UnitState {
    protected targetX: number
    protected targetY: number
    protected destinationX: number
    protected destinationY: number

    constructor(
        protected unit: Unit,
        protected target: Entity,
        protected isFindNewTarget = false
    ){

    }

    abstract enter(): void
    abstract update(time?: number, delta?: number): void 
    exit(){
        this.unit.setVelocity(0, 0)
    }
}

export class DeathState implements UnitState {
    constructor(
        private unit: Unit
    ){}

    enter(): void {
        this.unit.destroy()
    }

    update(): void {
    }
    exit(): void {
    }
    
}