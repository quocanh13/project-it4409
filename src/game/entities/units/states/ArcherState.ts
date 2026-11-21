import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { Archer } from "../Archer";
import { UnitState, UseAbilityState } from "./UnitState";
import { Unit } from "../Unit";
import { Building } from "../../buildings/Building";
import { Resource } from "../../resources/Resource";
import { FactionEntity } from "../../FactionEntity";

export class ArcherUseAbilityState extends UseAbilityState{
    protected useAbilityCompleCallback?: () => void
    private shootArrowCallback?:(
        animation: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
    )=>void

    constructor(
        protected archer: Archer, 
        protected target?: Entity,
        protected isChaseTarget = false,
        protected isFindNewTarget = false
    ) {
        super(archer, target, isChaseTarget, isFindNewTarget)
        this.target = target

        this.shootArrowCallback = (_animation, frame) => {
            if(!this.archer.isValidTarget(this.target)) 
                return this.handleCannotUseAbilityOnTarget()
            if(frame.index != 6) return

            this.archer.shootArrow(this.target!)
            this.archer.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
        }

        this.useAbilityCompleCallback = () => {
            if(!this.archer.isValidTarget(this.target))
                return this.handleCannotUseAbilityOnTarget()

            if(!this.archer.isTargetInRange(this.target))
                return this.handleTargetNotInRange()

            if(!this.archer.canUseAbility(this.target!))
                return this.handleCannotUseAbilityOnTarget()

            this.archer.faceToward(this.target!.x)
            this.archer.playIdle()

            this.timer = setTimeout(()=> {
                if(!this.archer.isValidTarget(this.target))
                    return this.handleCannotUseAbilityOnTarget()

                if(!this.archer.isTargetInRange(this.target))
                    return this.handleTargetNotInRange()

                if(!this.useAbilityCompleCallback || !this.shootArrowCallback || !this.archer.canUseAbility(this.target!)) 
                    return this.handleCannotUseAbilityOnTarget()
                this.archer.playUseAbility()

                this.archer.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
                this.archer.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
            }, this.archer.getUseAbilityDelay())
            
        }
    }

    protected handleTargetNotInRange(){
        if(!this.target) return this.archer.changeToIdleState()
        if(this.isChaseTarget) 
            return this.archer.changeToApproachingTarget(this.target, this.isFindNewTarget)
        else 
            return this.archer.changeToIdleState()
    }

    protected handleCannotUseAbilityOnTarget(){
        if(!this.target) return
        if(!this.isFindNewTarget) return this.archer.changeToIdleState()
        let targetType: typeof Entity | typeof Unit | typeof Building | typeof Resource
        if(this.target instanceof Unit) 
            targetType = Unit
        else if(this.target instanceof Building)
            targetType = Building
        else 
            targetType = Unit
        const target = this.archer.findTarget(targetType)

        if(target) return this.archer.changeToUseAbilityState(target, this.isChaseTarget, this.isFindNewTarget)
        else return this.archer.changeToIdleState()
    }

    enter(){
        if(this.archer.isValidTarget(this.target)){
            if(this.archer.isAlly(this.target as FactionEntity)) return this.archer.changeToIdleState()
        }

        if(!this.archer.isValidTarget(this.target))
            return this.handleCannotUseAbilityOnTarget()

        if(!this.archer.isTargetInRange(this.target))
            return this.handleTargetNotInRange()

        if(!this.useAbilityCompleCallback || !this.shootArrowCallback) 
            return this.archer.changeToIdleState()

        if(this.archer.canUseAbility(this.target)) {
            this.archer.faceToward(this.target!.x)
            this.archer.playUseAbility()

            this.archer.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
            this.archer.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        } else 
            return this.handleCannotUseAbilityOnTarget()
    }
    update(){
    }
    exit(){
        if(this.timer) clearTimeout(this.timer)
        this.timer = undefined

        if(this.useAbilityCompleCallback) this.archer.off(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        if(this.shootArrowCallback) this.archer.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)

        this.target = undefined
        this.useAbilityCompleCallback = undefined
        this.shootArrowCallback = undefined
    }
    
}
