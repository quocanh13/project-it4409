import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { ApproachingTargetState, UnitState, UseAbilityState } from "./UnitState";
import { Unit } from "../Unit";
import { Building } from "../../buildings/Building";
import { Resource } from "../../resources/Resource";
import { CombatEntity } from "../../CombatEntity";
import { RangedUnit } from "../RangedUnit";
import { DEPTH } from "../../../configs/game";
import { RangedBuilding } from "../../buildings/RangedBuilding";
import { GameScene } from "../../../scenes/GameScene";

export class RangedUnitApproachTargetState extends ApproachingTargetState{
    private targetX: number
    private targetY: number

    enter(): void {
        this.targetX = this.target.x
        this.targetY = this.target.y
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
            this.path = this.findNewPath()
            this.pathIndex = this.path.length > 1 ? 1 : 0
            this.moveToPathPoint()
        }

        // A ranged unit stops as soon as the target is inside its range, not when it reaches it.
        const d = Phaser.Math.Distance.Between(this.target.x, this.target.y, this.unit.x, this.unit.y)
        if(d <= this.unit.getUseAbilityRange()*0.9)
            return this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)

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
        const destinationX = this.target.x
        const destinationY = this.target.y
        return gameScene.gameMap.findPath(
            this.unit.x,
            this.unit.y,
            destinationX, destinationY,
            this.unit.getMovementLayer()
        )
    }
}

export class RangedUseAbilityState extends UseAbilityState{
    protected timer?: ReturnType<typeof setTimeout>
    protected useAbilityCompleCallback?: () => void
    private shootArrowCallback?:(
        animation: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
    )=>void

    constructor(
        protected unit: RangedUnit,
        protected target: Entity,
        protected isChaseTarget: boolean,
        protected isFindNewTarget: boolean
    ){
        super(unit, target, isChaseTarget, isFindNewTarget)
    }

    protected handleTargetNotInRange(){
        if(!this.target) return this.unit.changeToIdleState()
        if(this.isChaseTarget) 
            return this.unit.changeToApproachingTarget(this.target, this.isFindNewTarget)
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

    enter(){
        this.shootArrowCallback = (_animation, frame) => {
            if(!this.unit.isValidTarget(this.target)) 
                return this.handleCannotUseAbilityOnTarget()
            if(frame.index != this.unit.getLaunchFrame()) return

            this.unit.launchProjectile(this.target!)
            this.unit.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
        }

        this.useAbilityCompleCallback = () => {
            if(!this.unit.isValidTarget(this.target))
                return this.handleCannotUseAbilityOnTarget()

            if(!this.unit.isTargetInRange(this.target))
                return this.handleTargetNotInRange()

            if(!this.unit.canUseAbility(this.target!))
                return this.handleCannotUseAbilityOnTarget()

            this.unit.faceToward(this.target!.x)
            this.unit.playIdle()

            this.timer = setTimeout(()=> {
                if(!this.unit.isValidTarget(this.target))
                    return this.handleCannotUseAbilityOnTarget()

                if(!this.unit.isTargetInRange(this.target))
                    return this.handleTargetNotInRange()

                if(!this.useAbilityCompleCallback || !this.shootArrowCallback || !this.unit.canUseAbility(this.target!)) 
                    return this.handleCannotUseAbilityOnTarget()
                this.unit.playUseAbility()

                this.unit.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
                this.unit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
            }, this.unit.getUseAbilityDelay())
        }


        if(this.unit.isValidTarget(this.target)){
            if(this.unit.isAlly(this.target as CombatEntity)) return this.unit.changeToIdleState()
        }

        if(!this.unit.isValidTarget(this.target))
            return this.handleCannotUseAbilityOnTarget()

        if(!this.unit.isTargetInRange(this.target))
            return this.handleTargetNotInRange()

        if(!this.useAbilityCompleCallback || !this.shootArrowCallback) 
            return this.unit.changeToIdleState()

        if(this.unit.canUseAbility(this.target)) {
            this.unit.faceToward(this.target!.x)
            this.unit.playUseAbility()

            this.unit.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
            this.unit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        } else 
            return this.handleCannotUseAbilityOnTarget()
    }
    update(){
    }
    exit(){
        if(this.timer) clearTimeout(this.timer)
        this.timer = undefined

        if(this.useAbilityCompleCallback) this.unit.off(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        if(this.shootArrowCallback) this.unit.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)

        this.useAbilityCompleCallback = undefined
        this.shootArrowCallback = undefined
    }
    
}

export class OnRangedBuildingState implements UnitState{
    constructor(
        protected rangedUnit: RangedUnit,
        public rangedBuilding: RangedBuilding
    ){}

    enter(): void {
        if(!this.rangedBuilding.active)
            return this.rangedUnit.changeToIdleState()
        this.rangedUnit.playIdle()
        if(this.rangedUnit.onRangedBuildingPostion) return
        if(Phaser.Math.Distance.Between(this.rangedUnit.x, this.rangedUnit.y, this.rangedBuilding.x, this.rangedBuilding.y) >= 5)
            return this.rangedUnit.changeToMoveSate(
                this.rangedBuilding.x, 
                this.rangedBuilding.y, 
                ()=>{
                    if(this.rangedBuilding.active)
                        this.rangedUnit.changeToOnRangedBuildingState(this.rangedBuilding)
                    else
                        this.rangedUnit.changeToIdleState()
                }
            )

        const onRangedBuildingPostion = this.rangedBuilding.getOnRangedBuilding()
        if(onRangedBuildingPostion){
            this.rangedUnit.setPosition(onRangedBuildingPostion.x, onRangedBuildingPostion.y)
            this.rangedUnit.setDepth(onRangedBuildingPostion.depth)
        }
        else{
            this.rangedUnit.setPosition(this.rangedBuilding.x, this.rangedBuilding.y)
            const {x, y} = this.rangedBuilding.getNearPosition(this.rangedUnit.body!.halfHeight + 5)
            return this.rangedUnit.changeToMoveSate(x, y)
        }
        this.rangedUnit.onRangedBuildingPostion = onRangedBuildingPostion
        this.rangedBuilding.addUnit(this.rangedUnit)
    }
    update(time?: number, delta?: number): void {

    }

    exit(isResetPosition = true): void {
        if(!isResetPosition) return
        if(this.rangedUnit.onRangedBuildingPostion)
            this.rangedBuilding.returnPosition(this.rangedUnit.onRangedBuildingPostion)
        this.rangedBuilding.removeUnit(this.rangedUnit)
        this.rangedUnit.onRangedBuildingPostion = undefined
        this.rangedUnit.setDepth(DEPTH.UNIT)
    }
    
}

export class OnRangedBuildingUseAbilityState implements UnitState{
    protected timer?: ReturnType<typeof setTimeout>
    protected useAbilityCompleCallback?: () => void
    private shootArrowCallback?:(
        animation: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
    )=>void

    constructor(
        protected unit: RangedUnit, 
        protected target: Entity | undefined,
        public rangedBuilding: RangedBuilding,
        protected isFindNewTarget = false
    ) {
        this.shootArrowCallback = (_animation, frame) => {
            if(!this.unit.isValidTarget(this.target)) 
                return this.handleCannotUseAbilityOnTarget()
            if(frame.index != unit.getLaunchFrame()) return

            this.unit.launchProjectile(this.target!)
            this.unit.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
        }

        this.useAbilityCompleCallback = () => {
            if(!this.unit.isValidTarget(this.target))
                return this.handleCannotUseAbilityOnTarget()

            if(!this.unit.isTargetInRange(this.target))
                return this.handleTargetNotInRange()

            if(!this.unit.canUseAbility(this.target!))
                return this.handleCannotUseAbilityOnTarget()

            this.unit.faceToward(this.target!.x)
            this.unit.playIdle()

            this.timer = setTimeout(()=> {
                if(!this.unit.isValidTarget(this.target))
                    return this.handleCannotUseAbilityOnTarget()

                if(!this.unit.isTargetInRange(this.target))
                    return this.handleTargetNotInRange()

                if(!this.useAbilityCompleCallback || !this.shootArrowCallback || !this.unit.canUseAbility(this.target!)) 
                    return this.handleCannotUseAbilityOnTarget()
                this.unit.playUseAbility()

                this.unit.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
                this.unit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
            }, this.unit.getUseAbilityDelay())
            
        }
    }

    private findTargetInRange(): Entity | undefined{
        if(!this.target) return undefined
        let targetType: typeof Entity | typeof Unit | typeof Building | typeof Resource
        if(this.target instanceof Unit) 
            targetType = Unit
        else if(this.target instanceof Building)
            targetType = Building
        else 
            targetType = Unit

        // Only look for targets already inside the attack range, so the unit never has to leave the tower
        return this.unit.findTarget(targetType, this.target, this.unit.getUseAbilityRange())
    }

    // Keeps the unit on the tower: either shoot another target in range, or go back to the on-building state
    private findNewTargetOrReturnToRangedBuilding(){
        if(!this.target || !this.isFindNewTarget)
            return this.unit.changeToOnRangedBuildingState(this.rangedBuilding)

        const target = this.findTargetInRange()

        if(target) return this.unit.changeToOnRangedBuildingUseAbility(target, this.rangedBuilding, true)
        else return this.unit.changeToOnRangedBuildingState(this.rangedBuilding)
    }

    protected handleTargetNotInRange(){
        // Target is still alive but has left the range: never chase it on foot
        return this.findNewTargetOrReturnToRangedBuilding()
    }

    protected handleCannotUseAbilityOnTarget(){
        // Target is dead or can no longer be attacked
        return this.findNewTargetOrReturnToRangedBuilding()
    }

    enter(){
        const onRangedBuildingPostion = this.unit.onRangedBuildingPostion
        if(!onRangedBuildingPostion) return this.unit.changeToIdleState()
        this.unit.setPosition(this.unit.onRangedBuildingPostion!.x, onRangedBuildingPostion.y)
        this.unit.setDepth(onRangedBuildingPostion.depth)

        if(this.unit.isValidTarget(this.target)){
            if(this.unit.isAlly(this.target as CombatEntity)) return this.unit.changeToOnRangedBuildingState(this.rangedBuilding)
        }

        if(!this.unit.isValidTarget(this.target))
            return this.handleCannotUseAbilityOnTarget()

        if(!this.unit.isTargetInRange(this.target))
            return this.handleTargetNotInRange()

        if(!this.useAbilityCompleCallback || !this.shootArrowCallback) 
            return this.unit.changeToOnRangedBuildingState(this.rangedBuilding)

        if(this.unit.canUseAbility(this.target)) {
            this.unit.faceToward(this.target!.x)
            this.unit.playUseAbility()

            this.unit.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
            this.unit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        } else 
            return this.handleCannotUseAbilityOnTarget()
    }
    update(){
    }
    exit(isResetPosition = true){
        if(this.timer) clearTimeout(this.timer)
        this.timer = undefined

        if(this.useAbilityCompleCallback) this.unit.off(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        if(this.shootArrowCallback) this.unit.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)

        if(isResetPosition && this.unit.onRangedBuildingPostion){
            this.rangedBuilding.returnPosition(this.unit.onRangedBuildingPostion)
            this.rangedBuilding.removeUnit(this.unit)
            this.unit.onRangedBuildingPostion = undefined
            this.unit.setDepth(DEPTH.UNIT)
        }

        this.target = undefined
        this.useAbilityCompleCallback = undefined
        this.shootArrowCallback = undefined
    }
    
}
