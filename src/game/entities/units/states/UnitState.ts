import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { Unit } from "../Unit";
import { Building } from "../../buildings/Building";
import { Resource } from "../../resources/Resource";
import { CombatEntity } from "../../CombatEntity";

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
    constructor(
        private unit: Unit, 
        private x: number, 
        private y: number,
        private onMoveComplete: ((unit: Unit) => void) | undefined = undefined
    ) {}
    enter(){ 
        this.unit.faceToward(this.x)
        this.unit.moveStraightTo(this.x, this.y) 
    }
    update(){
        const body = this.unit.body as Phaser.Physics.Arcade.Body

        const distance = Phaser.Math.Distance.Between(body.center.x, body.center.y, this.x, this.y)

        if(distance <= 10){
            if(this.onMoveComplete)
                this.onMoveComplete(this.unit)
            else
                this.unit.changeToIdleState()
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