import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { Unit } from "../Unit";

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
        private y: number
    ) {}
    enter(){ 
        this.unit.faceToward(this.x)
        this.unit.moveStraightTo(this.x, this.y) 
    }
update(){
        const body = this.unit.body as Phaser.Physics.Arcade.Body

        const distance = Phaser.Math.Distance.Between(body.center.x, body.center.y, this.x, this.y)

        if(distance <= 10){
            this.unit.changeToIdleState()
        }
    }
    exit(): void {
        this.unit.setVelocity(0, 0)
    }
}

export class UseAbilityState implements UnitState {
    private useAbilityCompleCallback?: () => void
    private timer?: ReturnType<typeof setTimeout>

    constructor(
        private unit: Unit, 
        private target?: Entity,
        private isChaseTarget = false
    ) {
        this.target = target
        console.log(this.isChaseTarget)
        this.useAbilityCompleCallback = () => {
            console.log(1)
            if(!this.unit.isValidTarget(this.target))
                return this.unit.changeToIdleState()
            console.log(2)
            if(!this.unit.isTargetInRange(this.target)){
                if(this.isChaseTarget) 
                    return this.unit.changeToApproachingTarget(this.target!)
                else 
                    return this.unit.changeToIdleState()
            }
            console.log(3)
            if(!this.unit.canUseAbility(this.target) || this.unit.useAbilityOnTarget(this.target!))
                return this.unit.changeToIdleState()
            console.log(4)
            this.unit.faceToward(this.target!.x)
            this.unit.playIdle()

            this.timer = setTimeout(()=> {
                if(!this.unit.isValidTarget(this.target))
                    return this.unit.changeToIdleState()

                if(!this.unit.isTargetInRange(this.target)){
                    if(this.isChaseTarget) 
                        return this.unit.changeToApproachingTarget(this.target!)
                    else 
                        return this.unit.changeToIdleState()
                }

                if(!this.useAbilityCompleCallback || !this.unit.canUseAbility(this.target)) 
                    return this.unit.changeToIdleState()
                this.unit.playUseAbility()
                this.unit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
            }, this.unit.getUseAbilityDelay())
            
        }
    }

    enter(){
        if(!this.unit.isValidTarget(this.target))
            return this.unit.changeToIdleState()

        if(!this.unit.isTargetInRange(this.target)){
            if(this.isChaseTarget) 
                return this.unit.changeToApproachingTarget(this.target!)
            else 
                return this.unit.changeToIdleState()
        }
        if(!this.useAbilityCompleCallback) return this.unit.changeToIdleState()

        if(this.unit.canUseAbility(this.target)) {
            this.unit.faceToward(this.target!.x)
            this.unit.playUseAbility()
            this.unit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        } else this.unit.changeToIdleState()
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

export class ApproachingTargetState implements UnitState {
    private x: number
    private y: number
    constructor(
        private unit: Unit,
        private target: Entity
    ){}

    enter(): void {
        console.log("APPROACHING")
        this.x = this.target.x
        this.y = this.target.y
        this.x = this.x - (this.x < this.unit.x? -this.target.body!.halfWidth : this.target.body!.halfWidth)
        this.unit.faceToward(this.x)
        this.unit.moveStraightTo(this.x, this.y)
    }
    update(): void {
        const body = this.unit.body as Phaser.Physics.Arcade.Body
        const distance = Phaser.Math.Distance.Between(body.center.x, body.center.y, this.x, this.y)
        if(distance <= this.unit.getUseAbilityRange()/2){
            this.unit.changeToUseAbilityState(this.target, true)
        }
    }
    exit(): void {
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