import * as Phaser from "phaser"
import { ApproachingTargetState, UnitState, UseAbilityState } from "./UnitState"
import { randomInt } from "../../../utils/random"
import { Resource } from "../../resources/Resource"
import { Pawn } from "../soldiers/Pawn"
import { Gold } from "../../resources/Gold"
import { Tree } from "../../resources/Tree"
import { Sheep } from "../../resources/Sheep"
import { Pig } from "../../resources/Pig"
import { GameScene } from "../../../scenes/GameScene"
import { ResourceType } from "../../../types/resources"
import type { PathPoint } from "../../../terrains/GameMap"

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
            const castle = gameScene.gameState.castle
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

    enter(){
        this.useAbilityCompleCallback = () => {
            if(!this.unit.isValidTarget(this.target))
                return this.handleCannotUseAbilityOnTarget()

            if(!this.unit.isTargetInRange(this.target))
                return this.handleTargetNotInRange()

            if(!this.unit.canUseAbility(this.target)) 
                return this.handleCannotUseAbilityOnTarget()
            if(this.unit.useAbilityOnTarget(this.target!))
                return this.unit.changeToCarryingResourceState(this.target, this.target.getResourceQuantity())
            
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

        this.setActionType()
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

export class PawnApproachingTargetState extends ApproachingTargetState {
    private targetX: number
    private targetY: number
    /** The random offset from the resource, chosen when a new way is searched. */
    private destinationOffsetY = 0

    enter(): void {
        this.targetX = this.target.x
        this.targetY = this.target.y
        this.destinationOffsetY = randomInt(this.target.body!.halfHeight*0.3, this.target.body!.halfHeight*0.9)
        this.path = this.findNewPath()
        this.pathIndex = this.path.length > 1 ? 1 : 0
        this.moveToPathPoint()
    }

    update(): void {
        if(!this.target.active)
            return this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)

        // The target moved: search a new way from where the unit stands now.
        if(this.targetX != this.target.x || this.targetY != this.target.y){
            this.targetX = this.target.x
            this.targetY = this.target.y
            this.destinationOffsetY = randomInt(this.target.body!.halfHeight*0.3, this.target.body!.halfHeight*0.9)
            this.path = this.findNewPath()
            this.pathIndex = this.path.length > 1 ? 1 : 0
            this.moveToPathPoint()
        }

        this.checkReachDestination()
    }

    private checkReachDestination(){
        if(this.path.length === 0) return
        const point = this.path[this.pathIndex]
        const d = Phaser.Math.Distance.Between(point.x, point.y, this.unit.x, this.unit.y)
        if(d > 3) return
        if(this.pathIndex >= this.path.length - 1)
            return this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
        this.pathIndex++
        this.moveToPathPoint()
    }

    private moveToPathPoint(){
        if(this.path.length === 0) return
        const point = this.path[this.pathIndex]
        this.unit.faceToward(point.x)
        this.unit.moveStraightTo(point.x, point.y)
    }

    private findNewPath(){
        const gameScene = this.unit.scene as GameScene
        const destinationX = this.targetX > this.unit.x ? 
            this.targetX - this.target.body!.halfWidth - this.unit.body!.halfWidth - 1 : 
            this.targetX + this.target.body!.halfWidth + this.unit.body!.halfWidth + 1
        const destinationY = this.targetY + this.destinationOffsetY
        return gameScene.gameMap.findPath(
            this.unit.x,
            this.unit.y,
            destinationX, destinationY,
            this.unit.getMovementLayer()
        )
    }
}

export class PawnCarryingResourceState implements UnitState {
    private castleX: number
    private castleY: number
    private path: PathPoint[] = []
    private pathIndex = 0

    constructor(
        private unit: Pawn, 
        private target: Resource,
        private quantity: number
    ) {}
    enter(){ 
        this.unit.isPicking = true
        const gameScene = this.unit.scene as GameScene
        const castle = gameScene.gameState.castle
        this.castleX = castle.x
        this.castleY = castle.y
        this.path = this.findNewPath()
        this.pathIndex = this.path.length > 1 ? 1 : 0
        this.moveToPathPoint()
    }
    update(){
        const body = this.unit.body as Phaser.Physics.Arcade.Body
        const distance = Phaser.Math.Distance.Between(body.center.x, body.center.y, this.castleX, this.castleY)
        if(distance <= 10){
            const gameScene = this.unit.scene as GameScene
            let resouceType: ResourceType
            if(this.target instanceof Gold) resouceType = "GOLD"
            else if(this.target instanceof Tree) resouceType = "TREE"
            else if(this.target instanceof Pig) resouceType = "PIG"
            else resouceType = "SHEEP"
            gameScene.gameState.addResource(resouceType, this.quantity)
            this.unit.changeToUseAbilityState(this.target)
            return
        }
        this.checkReachDestination()
    }

    private checkReachDestination(){
        if(this.path.length === 0) return
        const point = this.path[this.pathIndex]
        const d = Phaser.Math.Distance.Between(point.x, point.y, this.unit.x, this.unit.y)
        if(d > 3) return
        if(this.pathIndex >= this.path.length - 1) return
        this.pathIndex++
        this.moveToPathPoint()
    }

    private moveToPathPoint(){
        if(this.path.length === 0) return
        const point = this.path[this.pathIndex]
        this.unit.faceToward(point.x)
        this.unit.moveStraightTo(point.x, point.y)
    }

    private findNewPath(){
        const gameScene = this.unit.scene as GameScene
        return gameScene.gameMap.findPath(
            this.unit.x,
            this.unit.y,
            this.castleX, this.castleY,
            this.unit.getMovementLayer()
        )
    }

    exit(): void {
        this.unit.setVelocity(0, 0)
        this.unit.isPicking = false
    }
}
