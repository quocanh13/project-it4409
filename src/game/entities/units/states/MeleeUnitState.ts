import * as Phaser from "phaser"
import { ApproachingTargetState, UseAbilityState } from "./UnitState"
import { randomInt } from "../../../utils/random"
import { Unit } from "../Unit"
import { Entity } from "../../Entity"
import { Building } from "../../buildings/Building"
import { Resource } from "../../resources/Resource"
import { CombatEntity } from "../../CombatEntity"

export class MeleeUseAbilityState extends UseAbilityState {
    protected useAbilityCompleCallback?: () => void
    protected timer?: ReturnType<typeof setTimeout>

    getTarget(): Entity{
        return this.target
    }

    protected handleTargetNotInRange(){
        if(this.isChaseTarget) 
            return this.unit.changeToApproachingTarget(this.target!, this.isFindNewTarget)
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
        this.useAbilityCompleCallback = undefined
    }
}

export class MeleeApproachingTargetState extends ApproachingTargetState {
    enter(): void {}

    update(): void {
        if(!this.target.active)
            return this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
        if(this.targetX != this.target.x || this.targetY != this.target.y){
            this.targetX = this.target.x
            this.targetY = this.target.y

            this.destinationX = this.targetX > this.unit.x ? 
                this.targetX - this.target.body!.halfWidth - this.unit.body!.halfWidth - 1 : 
                this.targetX + this.target.body!.halfWidth + this.unit.body!.halfWidth + 1
            
            if(this.target instanceof Building)
                this.destinationY = this.targetY + randomInt(this.target.body!.halfHeight*0.5, this.target.body!.halfHeight*0.9)
            else 
                this.destinationY = this.targetY + randomInt(-this.target.body!.halfHeight, this.target.body!.halfHeight)

            this.unit.faceToward(this.destinationX)
            this.unit.moveStraightTo(this.destinationX, this.destinationY)
        }

        const d = Phaser.Math.Distance.Between(this.destinationX, this.destinationY, this.unit.x, this.unit.y)
        if(d <= 3)
            this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
    }
}
