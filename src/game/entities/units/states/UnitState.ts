import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { Unit } from "../Unit";
import { Building } from "../../buildings/Building";
import { Resource } from "../../resources/Resource";
import { CombatEntity } from "../../CombatEntity";
import { WorldPoint } from "../../../terrains/GameMap";
import { GameScene } from "../../../scenes/GameScene";

export interface UnitState {
    enter(): void
    update(time?: number, delta?: number): void
    exit(): void
}

/** Distance (px) at which a unit counts as having reached an intermediate waypoint / the destination. */
const WAYPOINT_REACHED = 6
const DESTINATION_REACHED = 10

/** A walking unit that has not got closer to its waypoint for this long (ms) is blocked by other units. */
const STALL_TIME = 1200
/** Progress (px) that counts as getting closer. */
const STALL_PROGRESS = 4

/** Walks a unit along the waypoints of a path, one straight segment at a time. */
class PathWalk {
    private waypoints: WorldPoint[] = []
    private index = 0
    private destination: WorldPoint = { x: 0, y: 0 }
    private bestDistance = Infinity
    private lastProgress = 0

    constructor(private unit: Unit) {}

    /** Plans the way to (x, y) and starts walking. False when the unit cannot move at all. */
    start(x: number, y: number): boolean {
        this.destination = { x, y }
        this.waypoints = this.unit.planPath(x, y)
        this.index = 0
        this.unit.path = this.waypoints
        this.unit.pathIndex = 0
        if (this.waypoints.length === 0) return false
        this.headForWaypoint()
        return true
    }

    /** Call every frame. True once the last waypoint has been reached. */
    update(): boolean {
        if (this.index >= this.waypoints.length) return true
        const body = this.unit.body as Phaser.Physics.Arcade.Body
        const point = this.waypoints[this.index]
        const isLast = this.index === this.waypoints.length - 1
        const dx = point.x - body.center.x
        const dy = point.y - body.center.y
        const distance = Math.hypot(dx, dy)
        const reached = distance <= (isLast ? DESTINATION_REACHED : WAYPOINT_REACHED)
        // A fast unit can step over a waypoint in one frame: it has passed it once it moves away from it
        // (only close to it: a unit pushed back by others has not passed anything).
        const cellSize = (this.unit.scene as GameScene).map?.cellSize ?? 32
        const passed = distance < cellSize / 2 && dx * body.velocity.x + dy * body.velocity.y < 0
        if (reached || passed) {
            this.index++
            this.unit.pathIndex = this.index
            if (this.index >= this.waypoints.length) return true
            this.headForWaypoint()
            return false
        }
        // Other units push it off its line: keep aiming at the waypoint from where it is now.
        this.unit.scene.physics.moveTo(this.unit, point.x, point.y, this.unit.getSpeed())
        return this.checkStall(distance, isLast)
    }

    /** Blocked by other units: stop when the destination is taken anyway, else look for another way. */
    private checkStall(distance: number, isLast: boolean): boolean {
        const now = this.unit.scene.time.now
        if (distance < this.bestDistance - STALL_PROGRESS) {
            this.bestDistance = distance
            this.lastProgress = now
            return false
        }
        if (now - this.lastProgress < STALL_TIME) return false
        const cellSize = (this.unit.scene as GameScene).map?.cellSize ?? 32
        if (isLast && distance < cellSize * 3) return true
        return !this.start(this.destination.x, this.destination.y)
    }

    private headForWaypoint(): void {
        const point = this.waypoints[this.index]
        this.bestDistance = Infinity
        this.lastProgress = this.unit.scene.time.now
        this.unit.faceToward(point.x)
        this.unit.moveStraightTo(point.x, point.y)
    }
}

export class IdleState implements UnitState {
    constructor(private unit: Unit) {}
    enter(){ 
        this.unit.setVelocity(0, 0); 
        this.unit.path = []
        this.unit.playIdle() 
    }
    update(){}
    exit(){}
}

export class MoveState implements UnitState {
    private walk: PathWalk
    constructor(
        private unit: Unit, 
        private x: number, 
        private y: number
    ) {
        // Created here rather than in a field initializer, which could run before `unit` is assigned.
        this.walk = new PathWalk(unit)
    }

    enter(){ 
        if(!this.walk.start(this.x, this.y)) this.unit.changeToIdleState()
    }
    update(){
        if(this.walk.update()) this.unit.changeToIdleState()
    }
    exit(): void {
        this.unit.setVelocity(0, 0)
    }
}

export class UseAbilityState implements UnitState {
    protected useAbilityCompleCallback?: () => void
    protected timer?: ReturnType<typeof setTimeout>

    constructor(
        protected unit: Unit, 
        protected target?: Entity,
        protected isChaseTarget = false,
        protected isFindNewTarget = false
    ) {
        this.target = target
    }

    getTarget(): Entity | undefined{
        return this.target
    }

    protected handleTargetNotInRange(){
        if(this.isChaseTarget) 
            return this.unit.changeToApproachingTarget(this.target!, this.isChaseTarget)
        else 
            return this.unit.changeToIdleState()
    }

    protected handleCannotUseAbilityOnTarget(){
        if(!this.target) return
        if(!this.isFindNewTarget) return this.unit.changeToIdleState()
        let targetType: typeof Entity | typeof Unit | typeof Building | typeof Resource
        if(this.target instanceof Unit) 
            targetType = Unit
        else if(this.target instanceof Building)
            targetType = Building
        else 
            targetType = Unit
        const target = this.unit.findTarget(targetType, this.target)

        if(target) return this.unit.changeToUseAbilityState(target, this.isChaseTarget, this.isFindNewTarget)
        else return this.unit.changeToIdleState()
    }

    protected canStartUseAbility(): boolean{
        if(this.unit.isValidTarget(this.target)){
            if(this.unit.isAlly(this.target as CombatEntity)) return false
        }
        return true
    }

    enter(){
        this.useAbilityCompleCallback = () => {
            if(!this.unit.isValidTarget(this.target))
                return this.handleCannotUseAbilityOnTarget()

            if(!this.unit.isTargetInRange(this.target))
                return this.handleTargetNotInRange()

            if(!this.unit.canUseAbility(this.target) || this.unit.useAbilityOnTarget(this.target!)) 
                return this.handleCannotUseAbilityOnTarget()

            this.unit.faceToward(this.target!.x)
            this.unit.playIdle()

            this.timer = setTimeout(()=> {
                if(!this.unit.isValidTarget(this.target)) 
                    return this.handleCannotUseAbilityOnTarget()

                if(!this.unit.isTargetInRange(this.target))
                    return this.handleTargetNotInRange()

                if(!this.useAbilityCompleCallback || !this.unit.canUseAbility(this.target))
                    return this.handleCannotUseAbilityOnTarget()

                this.unit.playUseAbility()
                this.unit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
            }, this.unit.getUseAbilityDelay())
            
        }

        if(!this.canStartUseAbility()) return this.unit.changeToIdleState()

        if(!this.unit.isValidTarget(this.target))
            return this.handleCannotUseAbilityOnTarget()

        if(!this.unit.isTargetInRange(this.target))
            return this.handleTargetNotInRange()
        
        if(!this.useAbilityCompleCallback) 
            return this.unit.changeToIdleState()

        if(this.unit.canUseAbility(this.target)) {
            this.unit.faceToward(this.target!.x)
            this.unit.playUseAbility()
            this.unit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        } 
        else 
            return this.handleCannotUseAbilityOnTarget()
    }
    update(){
    }
    exit(){
        if(this.timer) clearTimeout(this.timer)
        this.timer = undefined

        if(this.useAbilityCompleCallback) this.unit.off(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)

        this.target = undefined
        this.useAbilityCompleCallback = undefined
    }
}

/** How often (ms) a unit chasing a target checks whether the target has moved away from its path. */
const REPATH_INTERVAL = 400
/** A unit that ends its path this close to its target (cells) waits for room instead of giving up. */
const WAIT_RANGE = 3

export class ApproachingTargetState implements UnitState {
    private walk: PathWalk
    private goal: WorldPoint = { x: 0, y: 0 }
    private nextRepath = 0
    private waiting = false
    /** How many times the unit found its spot by the target taken and tried again. */
    protected attempt = 0
    constructor(
        protected unit: Unit,
        protected target: Entity,
        protected isFindNewTarget = false
    ){
        this.walk = new PathWalk(unit)
    }

    enter(): void {
        if(!this.unit.isValidTarget(this.target)) return this.unit.changeToIdleState()
        this.planPath()
    }
    update(): void {
        if(!this.unit.isValidTarget(this.target)) return this.unit.changeToIdleState()
        // Same test as the ability itself, so the unit stops as soon as it can act.
        if(this.unit.isTargetInRange(this.target)){
            this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
            return
        }
        const now = this.unit.scene.time.now
        if(this.waiting){
            if(now < this.nextRepath) return
            this.waiting = false
            this.attempt++
            return this.planPath()
        }
        // A moving target (another unit): follow it when it gets more than a cell away from the old goal.
        if(now >= this.nextRepath){
            this.nextRepath = now + REPATH_INTERVAL
            const point = this.getApproachPoint()
            const cellSize = (this.unit.scene as GameScene).map?.cellSize ?? 32
            if(Phaser.Math.Distance.Between(point.x, point.y, this.goal.x, this.goal.y) > cellSize)
                return this.planPath()
        }
        if(!this.walk.update()) return
        // End of the path but still out of range. Close to the target, other units hold the spot: wait a
        // moment and try again (see `attempt`). Far from it, the target cannot be reached from here.
        const cellSize = (this.unit.scene as GameScene).map?.cellSize ?? 32
        if(!this.unit.isTargetInRange(this.target, cellSize * WAIT_RANGE)) return this.unit.changeToIdleState()
        this.waiting = true
        this.nextRepath = now + REPATH_INTERVAL
        this.unit.setVelocity(0, 0)
        this.unit.playIdle()
    }
    exit(): void {
        this.unit.setVelocity(0, 0)
    }

    private planPath(): void {
        this.goal = this.getApproachPoint()
        if(!this.walk.start(this.goal.x, this.goal.y)) this.unit.changeToIdleState()
    }

    /** The point of the target's body closest to the unit: the side of a building facing it, not its centre. */
    protected getApproachPoint(): WorldPoint {
        const self = this.unit.body as Phaser.Physics.Arcade.Body
        const body = this.target.body as Phaser.Physics.Arcade.Body
        return {
            x: Phaser.Math.Clamp(self.center.x, body.x, body.right),
            y: Phaser.Math.Clamp(self.center.y, body.y, body.bottom)
        }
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