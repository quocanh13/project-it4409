import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { Archer } from "../Archer";
import { UnitState } from "./UnitState";

export class ArcherUseAbilityState implements UnitState{
    private useAbilityCompleCallback?: () => void
    private shootArrowCallback?:(
        animation: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
    )=>void
    private timer?: ReturnType<typeof setTimeout>

    constructor(
        private archer: Archer, 
        private target?: Entity,
        private isChaseTarget = false
    ) {
        this.target = target

        this.shootArrowCallback = (_animation, frame) => {
            if(!this.archer.isValidTarget(this.target)) return this.archer.changeToIdleState()
            if(frame.index != 6) return

            this.archer.shootArrow(this.target!)
            this.archer.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
        }

        this.useAbilityCompleCallback = () => {
            if(!this.archer.isValidTarget(this.target))
                return this.archer.changeToIdleState()

            if(!this.archer.isTargetInRange(this.target)){
                if(this.isChaseTarget) 
                    return this.archer.changeToApproachingTarget(this.target!)
                else 
                    return this.archer.changeToIdleState()
            }

            if(!this.archer.canUseAbility(this.target!))
                return this.archer.changeToIdleState()
            this.archer.faceToward(this.target!.x)
            this.archer.playIdle()

            this.timer = setTimeout(()=> {
                if(!this.archer.isValidTarget(this.target))
                    return this.archer.changeToIdleState()

                if(!this.archer.isTargetInRange(this.target)){
                    if(this.isChaseTarget) 
                        return this.archer.changeToApproachingTarget(this.target!)
                    else 
                        return this.archer.changeToIdleState()
                }

                if(!this.useAbilityCompleCallback || !this.archer.canUseAbility(this.target!) || !this.shootArrowCallback) 
                    return this.archer.changeToIdleState()
                this.archer.playUseAbility()

                this.archer.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)

                this.archer.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
            }, this.archer.getUseAbilityDelay())
            
        }
    }

    enter(){
        if(!this.archer.isValidTarget(this.target))
            return this.archer.changeToIdleState()

        if(!this.archer.isTargetInRange(this.target)){
            if(this.isChaseTarget) 
                return this.archer.changeToApproachingTarget(this.target!)
            else 
                return this.archer.changeToIdleState()
        }

        if(!this.useAbilityCompleCallback || !this.shootArrowCallback) 
            return this.archer.changeToIdleState()

        if(this.archer.canUseAbility(this.target!)) {
            this.archer.faceToward(this.target!.x)
            this.archer.playUseAbility()

            this.archer.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
            this.archer.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        } else 
            this.archer.changeToIdleState()
    }
    update(){
    }
    exit(){
        if(this.timer) clearTimeout(this.timer)
        this.timer = undefined

        this.archer.off(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        this.archer.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)

        this.target = undefined
        this.useAbilityCompleCallback = undefined
        this.shootArrowCallback = undefined
    }
    
}