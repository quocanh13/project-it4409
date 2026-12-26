import * as Phaser from "phaser"
import { ApproachingTargetState, followPath, UseAbilityState } from "./UnitState"
import { deterministicInt } from "../../../utils/random"
import { Unit } from "../Unit"
import { Entity } from "../../Entity"
import { Building } from "../../buildings/Building"
import { Resource } from "../../resources/Resource"
import { CombatEntity } from "../../CombatEntity"
import { GameScene } from "../../../scenes/GameScene"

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
                return this.handleCannotUseAbilityOnTarget()

            this.useAbilityAfter(this.unit.getUseAbilityDelay())
        }

        if(!this.canStartUseAbility()) return this.unit.changeToIdleState()

        if(!this.unit.isValidTarget(this.target))
            return this.handleCannotUseAbilityOnTarget()

        if(!this.unit.isTargetInRange(this.target))
            return this.handleTargetNotInRange()
        
        if(!this.useAbilityCompleCallback) 
            return this.unit.changeToIdleState()

        if(this.unit.canUseAbility(this.target)) {
            // Clear the velocity left by the approach state. Otherwise crowd separation
            // still treats an attacking unit as moving and shoves it away every frame.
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

/** How often a unit looks for a new way when its way ended before the target was in range, until it gives up. */
const MAX_RETRIES = 5

export class MeleeApproachingTargetState extends ApproachingTargetState {
    private retries = 0

    enter(): void {
        this.targetX = this.target.x
        this.targetY = this.target.y
        this.path = this.findNewPath()
        this.pathIndex = this.path.length > 1 ? 1 : 0
        if (this.path.length === 0) return this.unit.changeToIdleState()
        this.pathIndex = followPath(this.unit, this.path, this.pathIndex)
    }

    update(): void {
        if(!this.target.active)
            return this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
        if(this.unit.isTargetInRange(this.target))
            return this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)

        // The path ends beside the target, not at its centre. Compare with the
        // target position saved when the path was made, and ignore tiny shoves.
        if(Phaser.Math.Distance.Between(this.targetX, this.targetY, this.target.x, this.target.y) > 12){
            this.targetX = this.target.x
            this.targetY = this.target.y
            this.path = this.findNewPath()
            this.pathIndex = this.path.length > 1 ? 1 : 0
        }
        this.pathIndex = followPath(this.unit, this.path, this.pathIndex)
        if (this.pathIndex === -2) {
            this.path = this.findNewPath()
            this.pathIndex = this.path.length > 1 ? 1 : 0
            if (this.path.length === 0) this.unit.changeToIdleState()
        } else if (this.pathIndex === -1) {
            // Others in the crowd shoved it off its way, a few px short of the target.
            if (++this.retries > MAX_RETRIES) return this.unit.changeToIdleState()
            this.path = this.findNewPath()
            this.pathIndex = this.path.length > 1 ? 1 : 0
            if (this.path.length === 0) this.unit.changeToIdleState()
        }
    }

    private findNewPath(){
        const gameScene = this.unit.scene as GameScene

        let destinationX = this.target.x > this.unit.x ? 
            this.target.x - this.target.body!.halfWidth - this.unit.body!.halfWidth - 1 : 
            this.target.x + this.target.body!.halfWidth + this.unit.body!.halfWidth + 1
        
        let destinationY
        if(this.target instanceof Building)
            destinationY = this.target.y + deterministicInt(this.target.body!.halfHeight*0.3, this.target.body!.halfHeight*0.9, `approach:${this.unit.networkId}:${this.target.networkId}`)
        else 
            destinationY = this.target.y + deterministicInt(-this.target.body!.halfHeight*0.7, this.target.body!.halfHeight*0.7, `approach:${this.unit.networkId}:${this.target.networkId}`)


        const path = gameScene.gameMap.findPath(
            this.unit.x,
            this.unit.y,
            destinationX, destinationY, this.unit.getMovementLayer(), false
        )
        return path
    }
}
