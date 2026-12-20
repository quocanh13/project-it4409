import * as Phaser from "phaser"
import { CombatEntity } from "../../CombatEntity";
import { Entity } from "../../Entity";
import { Unit } from "../Unit";
import { UseAbilityState } from "./UnitState";

export class MonkUseAbilityState extends UseAbilityState{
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
        const target = this.unit.findTarget(Unit, this.target)
        if(target) return this.unit.changeToUseAbilityState(target, this.isChaseTarget, this.isFindNewTarget)
        else return this.unit.changeToIdleState()
    }

    protected canStartUseAbility(): boolean{
        if(this.unit.isValidTarget(this.target)){
            if(!this.unit.isAlly(this.target as CombatEntity)) return false
        }
        return true
    }

    /** Stands by for `delay` (ms), then uses the ability on the target if it still can. */
    protected useAbilityAfter(delay: number){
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
        }, delay)
    }

    enter(){
        this.useAbilityCompleCallback = () => {
            if(!this.unit.isValidTarget(this.target))
                return this.handleCannotUseAbilityOnTarget()

            if(!this.unit.isTargetInRange(this.target))
                return this.handleTargetNotInRange()

            if(!this.unit.canUseAbility(this.target)) 
                return this.handleCannotUseAbilityOnTarget()
            this.unit.startAbilityCooldown()
            if(this.unit.useAbilityOnTarget(this.target!))
                return this.unit.changeToIdleState()

            this.useAbilityAfter(this.unit.getUseAbilityDelay())
        }

        if(!this.canStartUseAbility()) 
            return this.unit.changeToIdleState()

        if(!this.unit.isValidTarget(this.target))
            return this.handleCannotUseAbilityOnTarget()

        if(!this.unit.isTargetInRange(this.target))
            return this.handleTargetNotInRange()
        
        if(!this.useAbilityCompleCallback) 
            return this.unit.changeToIdleState()

        if(this.unit.canUseAbility(this.target)) {
            this.unit.setVelocity(0, 0)
            const cooldown = this.unit.getAbilityCooldown()
            if(cooldown > 0) return this.useAbilityAfter(cooldown)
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
