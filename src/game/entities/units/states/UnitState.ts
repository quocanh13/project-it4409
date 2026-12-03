import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { Unit } from "../Unit";
import type { PathPoint } from "../../../terrains/GameMap";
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

/** How close (px) the centre of a unit must come to a waypoint to head for the next one. */
const ARRIVE_DISTANCE = 6

export class MoveState implements UnitState {
    /** The way from the unit to the destination; path[0] is where it started. */
    private path: PathPoint[] = []
    /** The waypoint the unit is walking to. */
    private pathIndex = 0
    private finished = false

    constructor(
        private unit: Unit, 
        private x: number, 
        private y: number,
        private onMoveComplete: ((unit: Unit) => void) | undefined = undefined
    ) {}
    enter(){ 
        const layer = this.unit.getMovementLayer()

        // Flying units ignore the terrain: they go straight to the destination.
        if(layer === undefined){
            this.unit.playMove()
            this.unit.faceToward(this.x)
            this.unit.moveTo(this.x, this.y)
            return
        }

        const gameScene = this.unit.scene as GameScene
        this.path = gameScene.gameMap.findPath(this.unit.x, this.unit.y, this.x, this.y, layer)
        if(this.path.length === 0) return this.unit.changeToIdleState()

        // path[0] is the unit itself, so the first waypoint to walk to is path[1].
        this.unit.altitudeLevel = this.path[0].altitudeLevel
        if(this.path.length === 1) return this.finish()
        this.pathIndex = 1
        this.unit.playMove()
        this.moveToCurrentWaypoint()
    }
    update(){
        if(this.finished) return
        const body = this.unit.body as Phaser.Physics.Arcade.Body

        if(this.path.length === 0){
            // Flying: done when the destination is close enough.
            const distance = Phaser.Math.Distance.Between(body.center.x, body.center.y, this.x, this.y)
            if(distance <= ARRIVE_DISTANCE) this.finish()
            return
        }

        const waypoint = this.path[this.pathIndex]
        const distance = Phaser.Math.Distance.Between(body.center.x, body.center.y, waypoint.x, waypoint.y)
        if(distance > ARRIVE_DISTANCE) return

        // A stair changes the height level: keep the unit on the waypoint's level.
        this.unit.altitudeLevel = waypoint.altitudeLevel
        if(this.pathIndex >= this.path.length - 1) return this.finish()

        this.pathIndex++
        this.moveToCurrentWaypoint()
    }
    private moveToCurrentWaypoint(){
        const waypoint = this.path[this.pathIndex]
        this.unit.faceToward(waypoint.x)
        this.unit.moveTo(waypoint.x, waypoint.y)
    }
    private finish(){
        if(this.finished) return
        this.finished = true
        this.unit.setVelocity(0, 0)
        if(this.onMoveComplete)
            this.onMoveComplete(this.unit)
        else
            this.unit.changeToIdleState()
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