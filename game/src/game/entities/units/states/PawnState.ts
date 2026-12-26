import * as Phaser from "phaser"
import { ApproachingTargetState, followPath, UnitState, UseAbilityState } from "./UnitState"
import { deterministicInt } from "../../../utils/random"
import { Resource } from "../../resources/Resource"
import { Pawn } from "../soldiers/Pawn"
import { Gold } from "../../resources/Gold"
import { Tree } from "../../resources/Tree"
import { Sheep } from "../../resources/Sheep"
import { Pig } from "../../resources/Pig"
import { GameScene } from "../../../scenes/GameScene"
import { ResourceType } from "../../../types/resources"
import type { PathPoint } from "../../../terrains/GameMap"
import type { Castle } from "../../buildings/Castle"

export class PawnUseAbilityState extends UseAbilityState {
    protected useAbilityCompleCallback?: () => void
    protected timer?: ReturnType<typeof setTimeout>

    constructor(
        protected unit: Pawn, 
        protected target: Resource,
    ) {
        super(unit, target, true, true)
    }

    getTarget(): Resource{
        return this.target
    }

    protected handleTargetNotInRange(){
        if(this.isChaseTarget) 
            return this.unit.changeToApproachingTarget(this.target!, this.isFindNewTarget)
        else 
            return this.unit.changeToIdleState()
    }

    protected handleCannotUseAbilityOnTarget(){
        if(!this.isFindNewTarget) return this.unit.changeToIdleState()
        
        let newTarget: Resource | undefined
        if(this.target instanceof Gold)
            newTarget = this.unit.findResource(Gold)
        else if(this.target instanceof Tree)
            newTarget = this.unit.findResource(Tree)
        else if(this.target instanceof Sheep)
            newTarget = this.unit.findResource(Sheep)
        else if(this.target instanceof Pig)
            newTarget = this.unit.findResource(Pig)

        if(newTarget) return this.unit.changeToUseAbilityState(newTarget)
        else {
            const gameScene = this.unit.scene as GameScene
            const castle = gameScene.nearestCastle(this.unit)
            if(!castle) return this.unit.changeToIdleState()
            const {x, y} = castle.getNearPosition()
            return this.unit.changeToMoveSate(x, y)
        }
    }

    protected setActionType(){
        if(this.target instanceof Gold) return this.unit.actionType = "GOLD"
        if(this.target instanceof Tree) return this.unit.actionType = "TREE"
        if(this.target instanceof Sheep) return this.unit.actionType = "SHEEP"
        if(this.target instanceof Pig) return this.unit.actionType = "SHEEP"
        return this.unit.actionType = "NONE"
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
                return this.unit.changeToCarryingResourceState(this.target, this.target.getResourceQuantity())
            
            this.useAbilityAfter(this.unit.getUseAbilityDelay())
        }

        this.setActionType()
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

export class PawnApproachingTargetState extends ApproachingTargetState {
    enter(): void {
        this.targetX = this.target.x
        this.targetY = this.target.y
        this.path = this.findNewPath()
        this.pathIndex = this.path.length > 1 ? 1 : 0
        if (this.path.length === 0) return this.unit.changeToIdleState()
        this.pathIndex = followPath(this.unit, this.path, this.pathIndex)
    }

    update(): void {
        if(!this.target.active){
            return this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
        }
        if (this.unit.isTargetInRange(this.target))
            return this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)

        if(this.targetX != this.target.x || this.targetY != this.target.y){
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
        } else if (this.pathIndex === -1)
            this.unit.changeToIdleState()
    }

    private findNewPath(){
        const gameScene = this.unit.scene as GameScene

        let destinationX = this.target.x > this.unit.x ? 
            this.target.x - this.target.body!.halfWidth - this.unit.body!.halfWidth - 1 : 
            this.target.x + this.target.body!.halfWidth + this.unit.body!.halfWidth + 1
        
        let destinationY
        destinationY = this.target.y + deterministicInt(this.target.body!.halfHeight*0.3, this.target.body!.halfHeight*0.9, `pawn-approach:${this.unit.networkId}:${this.target.networkId}`)

        const path = gameScene.gameMap.findPath(
            this.unit.x,
            this.unit.y,
            destinationX, destinationY, "land", false
        )
        return path
    }
}

export class PawnCarryingResourceState implements UnitState {
    private castle?: Castle
    private dropoffX: number
    private dropoffY: number
    private path: PathPoint[] = []
    private pathIndex = 0

    constructor(
        private unit: Pawn, 
        private target: Resource,
        private quantity: number
    ) {}
    enter(){ 
        this.unit.isPicking = true
        this.goToCastle()
    }
    /** Sets off for the nearest castle of the faction that stands; without one the pawn has nowhere to go. */
    private goToCastle(){
        this.castle = (this.unit.scene as GameScene).nearestCastle(this.unit)
        this.path = this.findNewPath()
        const dropoff = this.path[this.path.length - 1]
        if (!dropoff) return this.unit.changeToIdleState()
        this.dropoffX = dropoff.x
        this.dropoffY = dropoff.y
        this.pathIndex = this.path.length > 1 ? 1 : 0
        this.pathIndex = followPath(this.unit, this.path, this.pathIndex)
    }
    update(){
        if(!this.castle?.active) return this.goToCastle()
        const distance = Phaser.Math.Distance.Between(this.unit.x, this.unit.y, this.dropoffX, this.dropoffY)
        if(distance <= Math.max(10, this.unit.getSpeed() * (this.unit.scene as GameScene).stepMs / 1000 + 1)){
            const gameScene = this.unit.scene as GameScene
            let resouceType: ResourceType
            if(this.target instanceof Gold) resouceType = "GOLD"
            else if(this.target instanceof Tree) resouceType = "TREE"
            else if(this.target instanceof Pig) resouceType = "PIG"
            else resouceType = "SHEEP"
            gameScene.gameStateOf(this.unit.factionId)?.addResource(resouceType, this.quantity)
            this.unit.changeToUseAbilityState(this.target)
            return
        }
        this.pathIndex = followPath(this.unit, this.path, this.pathIndex)
        if (this.pathIndex === -2) {
            this.path = this.findNewPath()
            const dropoff = this.path[this.path.length - 1]
            if (!dropoff) return this.unit.changeToIdleState()
            this.dropoffX = dropoff.x
            this.dropoffY = dropoff.y
            this.pathIndex = this.path.length > 1 ? 1 : 0
        }
    }

    private findNewPath(): PathPoint[] {
        if(!this.castle) return []
        const gameScene = this.unit.scene as GameScene
        return gameScene.gameMap.findPath(
            this.unit.x,
            this.unit.y,
            this.castle.x, this.castle.y,
            this.unit.getMovementLayer(), false
        )
    }

    exit(): void {
        this.unit.setVelocity(0, 0)
        this.unit.isPicking = false
    }
}
