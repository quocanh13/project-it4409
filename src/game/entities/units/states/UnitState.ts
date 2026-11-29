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
        this.unit.moveTo(this.x, this.y)
    }
    update(){
        const body = this.unit.body as Phaser.Physics.Arcade.Body

        const distance = Phaser.Math.Distance.Between(body.center.x, body.center.y, this.x, this.y)

        // The path of an unreachable destination ends short of it: the move is over there too.
        if(distance <= 10 || this.unit.isAtPathEnd()){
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

/** How often (ms) an attack-moving unit looks around for enemies. */
const LOOK_INTERVAL = 250

/**
 * Walking to a point while ready to fight: the unit engages the closest enemy its team can see within its
 * sight, and walks on to the point once that enemy is gone.
 */
export class AttackMoveState extends MoveState {
    private nextLook = 0

    constructor(private attacker: Unit, private goalX: number, private goalY: number) {
        super(attacker, goalX, goalY)
    }

    update(){
        const now = this.attacker.scene.time.now
        if(now >= this.nextLook){
            this.nextLook = now + LOOK_INTERVAL
            const enemy = this.attacker.findEnemyInSight()
            if(enemy){
                // Remembered by the unit: it comes back to this order when it has nothing left to do.
                this.attacker.resumeOrder = { x: this.goalX, y: this.goalY }
                return this.attacker.changeToUseAbilityState(enemy, true, false)
            }
        }
        super.update()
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