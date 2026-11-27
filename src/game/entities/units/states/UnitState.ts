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

export class ApproachingTargetState implements UnitState {
    protected x: number
    protected y: number
    constructor(
        protected unit: Unit,
        protected target: Entity,
        protected isFindNewTarget = false
    ){}

    enter(): void {
        console.log("APPROACHING")
    }
    update(): void {
        if(!this.target.active) return this.unit.changeToIdleState()
        if(this.x != this.target.x || this.y != this.target.y){
            this.x = this.x = this.x - (this.x < this.unit.x? - this.target.body!.halfWidth : this.target.body!.halfWidth)
            this.y = this.target.y
            this.unit.faceToward(this.x)
            this.unit.moveStraightTo(this.x, this.y)
        }
        const body = this.unit.body as Phaser.Physics.Arcade.Body
        const distance = Phaser.Math.Distance.Between(body.center.x, body.center.y, this.x, this.y)
        if(distance <= this.unit.getUseAbilityRange()/2){
            this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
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