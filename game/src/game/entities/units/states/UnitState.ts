import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { Unit } from "../Unit";
import type { PathPoint } from "../../../terrains/GameMap";
import { GameScene } from "../../../scenes/GameScene";
import type { Boat } from "../../Boat";
import { OnBoatPostion } from "../../../types/boat";
import { BOARD_RANGE, LOOK_INTERVAL } from "../../../configs/game";

export interface UnitState {
    enter(): void
    update(time?: number, delta?: number): void
    exit(): void
}

/** How near (in cells) a unit has to come to a waypoint before it may turn to the next one. */
const WAYPOINT_REACH = 1.5

/** How long (ms) a unit keeps trying when it gets no nearer: to its place, and further back on its way, where
 * it may only be waiting for the units ahead to move on. */
const GIVE_UP_AT_PLACE = 500
const GIVE_UP_ON_WAY = 3000
/** Getting nearer by less than this (px) is no progress. */
const PROGRESS = 4

/**
 * The waypoint the unit walks to now, from `index` on; path.length when it stands on the last one.
 * A waypoint is only a corner to get round: near it, the unit goes on as soon as the way to the next one is
 * clear. Units that walk together share their waypoints and keep each other off the exact spot, so waiting to
 * stand on it would hold all of them there.
 */
function nextWaypoint(unit: Unit, path: PathPoint[], index: number): number {
    const map = (unit.scene as GameScene).gameMap
    const layer = unit.getMovementLayer()
    // Accept a waypoint within one frame's travel, so a fast unit cannot step past it.
    const step = unit.getSpeed() * (unit.scene as GameScene).stepMs / 1000
    for (; index < path.length; index++) {
        const distance = Phaser.Math.Distance.Between(unit.x, unit.y, path[index].x, path[index].y)
        if (distance <= Math.max(3, step + 1)) continue
        const next = path[index + 1]
        if (!next || !layer || distance > map.cellSize * WAYPOINT_REACH) break
        if (!map.canMoveSegment(unit.x, unit.y, next.x, next.y, layer)) break
    }
    return index
}

/** Follow a path without stepping past short waypoints. -1 means arrived; -2 means replan. */
export function followPath(unit: Unit, path: PathPoint[], index: number): number {
    if (path.length === 0) {
        unit.setVelocity(0, 0)
        return -2
    }
    if (index < 0) index = path.length - 1
    index = nextWaypoint(unit, path, index)
    if (index >= path.length) {
        unit.setVelocity(0, 0)
        return -1
    }
    const point = path[index]
    const layer = unit.getMovementLayer()
    if (layer) {
        const step = unit.getSpeed() * (unit.scene as GameScene).stepMs / 1000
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

/** When a unit that stands by looks around next. Units do not all look in the same step. */
export class Lookout {
    private next: number

    constructor(private unit: Unit) {
        this.next = unit.scene.time.now + unit.networkId % 10 * LOOK_INTERVAL / 10
    }
    isDue(): boolean {
        const { now } = this.unit.scene.time
        if(now < this.next) return false
        this.next = now + LOOK_INTERVAL
        return true
    }
}

export class IdleState implements UnitState {
    private lookout?: Lookout
    constructor(private unit: Unit) {}
    enter(){
        this.unit.setVelocity(0, 0);
        this.unit.playIdle()
    }
    update(){
        this.lookout ??= new Lookout(this.unit)
        if(this.lookout.isDue()) this.unit.lookAround()
    }
    exit(){}
}

export class MoveState implements UnitState {
    protected path: PathPoint[] = []
    private pathIndex: number = 0
    /** The least way that was left so far, and for how long (ms) it has not become less. */
    private leastLeft = Infinity
    private stalledFor = 0

    constructor(
        protected unit: Unit,
        protected x: number,
        protected y: number,
        protected onMoveComplete: ((unit: Unit) => void) | undefined = undefined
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
        const index = followPath(this.unit, this.path, this.pathIndex)
        if(index === -2){
            const map = (this.unit.scene as GameScene).gameMap
            this.path = map.findPath(this.unit.x, this.unit.y, this.x, this.y, this.unit.getMovementLayer(), false)
            if(this.path.length === 0) return this.unit.changeToIdleState()
            this.pathIndex = this.path.length > 1 ? 1 : 0
            // The new way may be longer: progress is measured on it, but the time lost still counts.
            this.leastLeft = Infinity
            const next = this.path[this.pathIndex]
            this.unit.faceToward(next.x)
            this.unit.moveStraightTo(next.x, next.y)
        } else if(index === -1) return this.arrive()
        else this.pathIndex = index
        if(this.isHeldUp()) this.arrive()
    }

    /** True when the unit has stopped getting nearer: others stand on its place or fill the way to it. It then
     * rests where it is instead of pushing them for ever. */
    private isHeldUp(): boolean {
        let left = 0
        let from: { x: number, y: number } = this.unit
        for(let i = this.pathIndex; i < this.path.length; i++){
            left += Phaser.Math.Distance.Between(from.x, from.y, this.path[i].x, this.path[i].y)
            from = this.path[i]
        }
        if(left < this.leastLeft - PROGRESS){
            // The first measure of a way is no progress yet.
            if(this.leastLeft !== Infinity) this.stalledFor = 0
            this.leastLeft = left
        }
        this.stalledFor += (this.unit.scene as GameScene).stepMs
        const atPlace = this.pathIndex === this.path.length - 1
        return this.stalledFor >= (atPlace ? GIVE_UP_AT_PLACE : GIVE_UP_ON_WAY)
    }

    private arrive(){
        if(this.onMoveComplete) this.onMoveComplete(this.unit)
        else this.unit.changeToIdleState()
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

    getTarget(){
        return this.target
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

/** How far (px) a boat may sail off before the units on their way to it look for a new way. */
const BOAT_MOVED = 100

/** The unit walks to the shore nearest to a boat and gets on as soon as the boat is near. A boat that lies too far from
 * that shore comes for it. */
export class BoardState extends MoveState {
    private atShore = false

    constructor(unit: Unit, private boat: Boat){
        super(unit, boat.x, boat.y, () => {
            this.atShore = true
            unit.setVelocity(0, 0)
            unit.playIdle()
        })
    }

    enter(): void {
        super.enter()
        const shore = this.path[this.path.length - 1]
        if(shore && this.boat.unitState instanceof IdleState
            && Phaser.Math.Distance.Between(shore.x, shore.y, this.boat.x, this.boat.y) > BOARD_RANGE)
            this.boat.changeToMoveSate(shore.x, shore.y)
    }

    update(): void {
        if(!this.boat.active || !this.boat.hasRoom()) return this.unit.changeToIdleState()
        if(this.unit.gapTo(this.boat) <= BOARD_RANGE)
            return this.unit.changeState(new OnBoatState(this.unit, this.boat))
        if(Phaser.Math.Distance.Between(this.x, this.y, this.boat.x, this.boat.y) > BOAT_MOVED)
            return this.unit.changeState(new BoardState(this.unit, this.boat))
        if(!this.atShore) return super.update()
        if(this.boat.unitState instanceof IdleState) this.unit.changeToIdleState()
    }
}

/** The unit stands on a boat and goes where it goes: nobody can hit it there, and it does not fight. */
export class OnBoatState implements UnitState {
    private position?: OnBoatPostion
    constructor(
        protected unit: Unit,
        public readonly boat: Boat
    ){
    }

    enter(): void {
        this.position = this.boat.getOnBoat(this.unit)
        if(!this.position) return this.unit.changeToIdleState()
        this.unit.setVelocity(0, 0)
        this.unit.playIdle()
        this.unit.body!.enable = false
        this.update()
    }

    update(): void {
        if(this.position) this.unit.setPosition(this.boat.x + this.position.x, this.boat.y + this.position.y)
    }
    exit(): void {
        if(!this.position) return
        this.boat.removeUnit(this.unit, this.position)
        this.position = undefined
        if(this.unit.body) this.unit.body.enable = true
    }
}
