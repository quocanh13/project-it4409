import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { Unit } from "../Unit";
import type { PathPoint } from "../../../terrains/GameMap";
import { GameScene } from "../../../scenes/GameScene";
import { Boat } from "../../Boat";
import { OnBoatPostion } from "../../../types/boat";

export interface UnitState {
    enter(): void
    update(time?: number, delta?: number): void
    exit(): void
}

/** Follow a path without stepping past short waypoints. -1 means arrived; -2 means replan. */
export function followPath(unit: Unit, path: PathPoint[], index: number): number {
    if (path.length === 0) {
        unit.setVelocity(0, 0)
        return -2
    }
    if (index < 0) index = path.length - 1
    const step = unit.getSpeed() * unit.scene.game.loop.delta / 1000
    while (index < path.length) {
        const point = path[index]
        if (Phaser.Math.Distance.Between(unit.x, unit.y, point.x, point.y) > Math.max(3, step + 1)) break
        index++
    }
    if (index >= path.length) {
        unit.setVelocity(0, 0)
        return -1
    }
    const point = path[index]
    const layer = unit.getMovementLayer()
    if (layer) {
        const distance = Phaser.Math.Distance.Between(unit.x, unit.y, point.x, point.y)
        const probe = Math.min(distance, Math.max(8, step * 2))
        const x = distance ? unit.x + (point.x - unit.x) * probe / distance : unit.x
        const y = distance ? unit.y + (point.y - unit.y) * probe / distance : unit.y
        if (!(unit.scene as GameScene).gameMap.canMoveSegment(unit.x, unit.y, x, y, layer)) {
            unit.setVelocity(0, 0)
            return -2
        }
    }
    unit.faceToward(point.x)
    unit.moveStraightTo(point.x, point.y)
    return index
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
        this.path = this.unit.getMovementLayer() === undefined
            ? [{ x: this.unit.x, y: this.unit.y, altitudeLevel: 0 }, { x: this.x, y: this.y, altitudeLevel: 0 }]
            : gameScene.gameMap.findPath(
            this.unit.x,
            this.unit.y,
            this.x,
            this.y,
            this.unit.getMovementLayer(),
            false
        )
        if(this.path.length == 0) return this.unit.changeToIdleState()
        // findPath includes the unit's current position as its first point. Starting there
        // briefly stops the unit on every new order, which is noticeable with rapid clicks.
        this.pathIndex = this.path.length > 1 ? 1 : 0
        const next = this.path[this.pathIndex]
        this.unit.faceToward(next.x)
        this.unit.moveStraightTo(next.x, next.y)
    }

    update(){
        const pathPoint = this.path[this.pathIndex]
        const distance = Phaser.Math.Distance.Between(this.unit.x, this.unit.y, pathPoint.x, pathPoint.y)
        // Accept a waypoint within one frame's travel, so a fast unit cannot step past it.
        const frameStep = this.unit.getSpeed() * this.unit.scene.game.loop.delta / 1000
        const map = (this.unit.scene as GameScene).gameMap
        const probe = Math.min(distance, Math.max(8, frameStep * 2))
        const probeX = distance > 0 ? this.unit.x + (pathPoint.x - this.unit.x) * probe / distance : this.unit.x
        const probeY = distance > 0 ? this.unit.y + (pathPoint.y - this.unit.y) * probe / distance : this.unit.y
        const layer = this.unit.getMovementLayer()
        if (layer && !map.canMoveSegment(this.unit.x, this.unit.y, probeX, probeY, layer)) {
            this.path = map.findPath(this.unit.x, this.unit.y, this.x, this.y, layer, false)
            if (this.path.length === 0) return this.unit.changeToIdleState()
            this.pathIndex = this.path.length > 1 ? 1 : 0
            const next = this.path[this.pathIndex]
            this.unit.faceToward(next.x)
            this.unit.moveStraightTo(next.x, next.y)
            return
        }
        if(distance <= Math.max(3, frameStep + 1)){
            if(this.pathIndex == this.path.length - 1){
                if(this.onMoveComplete)
                    this.onMoveComplete(this.unit)
                else
                    this.unit.changeToIdleState()
            } else {
                this.pathIndex++
                this.unit.faceToward(this.path[this.pathIndex].x)
                this.unit.moveStraightTo(this.path[this.pathIndex].x, this.path[this.pathIndex].y) 
            }
        } else this.unit.moveTo(pathPoint.x, pathPoint.y)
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
    protected path: PathPoint[]
    protected pathIndex: number = 0
    protected targetX: number
    protected targetY: number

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

export class OnBoatState implements UnitState {
    private position: OnBoatPostion
    constructor(
        protected unit: Unit,
        protected boat: Boat
    ){
    }

    enter(): void {
        const position = this.boat.getOnBoat()
        if(!position) 
            return this.unit.changeToIdleState()
        this.position = position
        const d = Phaser.Math.Distance.Between(
            this.unit.x, 
            this.unit.y, 
            this.boat.x, 
            this.boat.y
        )
        console.log(d, this.boat.body!.halfWidth)
        if(d > this.boat.body!.halfWidth + this.unit.body!.width) 
            return this.unit.changeToIdleState()
        this.unit.setPosition(position.x, position.y)
        this.unit.setDepth(position.depth)
    }

    update(): void {

    }
    exit(): void {
        this.boat.returnPosition(this.position)
    }
    
}
