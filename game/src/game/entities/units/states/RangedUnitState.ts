import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { ApproachingTargetState, followPath, Lookout, UnitState, UseAbilityState } from "./UnitState";
import { Unit } from "../Unit";
import { Building } from "../../buildings/Building";
import { Resource } from "../../resources/Resource";
import { CombatEntity } from "../../CombatEntity";
import { RangedUnit } from "../RangedUnit";
import { DEPTH } from "../../../configs/game";
import { RangedBuilding } from "../../buildings/RangedBuilding";
import { GameScene } from "../../../scenes/GameScene";

export class RangedUnitApproachTargetState extends ApproachingTargetState{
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

        if(this.targetX != this.target.x || this.targetY != this.target.y){
            this.targetX = this.target.x
            this.targetY = this.target.y
            this.path = this.findNewPath()
            this.pathIndex = this.path.length > 1 ? 1 : 0
        }

        if (this.unit.isTargetInRange(this.target))
            return this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)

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
        const destinationX = this.target.x
        const destinationY = this.target.y
        return gameScene.gameMap.findPath(
            this.unit.x,
            this.unit.y,
            destinationX, destinationY,
            this.unit.getMovementLayer(), false
        )
    }
}

/** How long (ms) `animation` still runs when it has just come to `frame`. */
function restOfAnimation(animation: Phaser.Animations.Animation, frame: Phaser.Animations.AnimationFrame): number {
    return (animation.frames.length - frame.index + 1) * animation.msPerFrame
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
        // Drawn off by this target, the unit goes back to the one it was sent at; when that is gone, it finds another.
        if(this.unit.resumeOrder()) return
        const isFindNewTarget = this.isFindNewTarget || this.unit.hasOrderedTarget()
        if(!isFindNewTarget) return this.unit.changeToIdleState()
        let targetType: typeof Entity | typeof Unit | typeof Building | typeof Resource
        if(this.target instanceof Unit) 
            targetType = Unit
        else if(this.target instanceof Building)
            targetType = Building
        else 
            targetType = Unit
        const target = this.unit.findTarget(targetType, this.target)

        if(target) return this.unit.changeToUseAbilityState(target, this.isChaseTarget, isFindNewTarget)
        else return this.unit.changeToIdleState()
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

            if(!this.useAbilityCompleCallback || !this.shootArrowCallback || !this.unit.canUseAbility(this.target!)) 
                return this.handleCannotUseAbilityOnTarget()
            this.unit.playUseAbility()

            this.unit.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
            this.unit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        }, delay)
    }

    enter(){
        this.shootArrowCallback = (animation, frame) => {
            if(!this.unit.isValidTarget(this.target)) 
                return this.handleCannotUseAbilityOnTarget()
            if(frame.index != this.unit.getLaunchFrame()) return

            this.unit.launchProjectile(this.target!)
            this.unit.startAbilityCooldown(restOfAnimation(animation, frame))
            this.unit.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
        }

        this.useAbilityCompleCallback = () => {
            if(!this.unit.isValidTarget(this.target))
                return this.handleCannotUseAbilityOnTarget()

            if(!this.unit.isTargetInRange(this.target))
                return this.handleTargetNotInRange()

            if(!this.unit.canUseAbility(this.target!))
                return this.handleCannotUseAbilityOnTarget()

            this.useAbilityAfter(this.unit.getUseAbilityDelay())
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
            this.unit.setVelocity(0, 0)
            const cooldown = this.unit.getAbilityCooldown()
            if(cooldown > 0) return this.useAbilityAfter(cooldown)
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

/** How far (px) from a ranged building a unit gets on it, when its way there has ended. */
const CLIMB_RANGE = 64

export class OnRangedBuildingState implements UnitState{
    private lookout?: Lookout
    constructor(
        protected rangedUnit: RangedUnit,
        public rangedBuilding: RangedBuilding,
        /** The unit has walked as near to the building as it can. */
        private hasArrived = false
    ){}

    enter(): void {
        if(!this.rangedBuilding.active)
            return this.rangedUnit.changeToIdleState()
        this.rangedUnit.playIdle()
        if(this.rangedUnit.onRangedBuildingPostion) return
        // The centre of the building may be blocked (by the building itself, depending on where it stands on the grid, or
        // by what is around it): then the way ends beside it, and walking there again would never end.
        if(this.hasArrived){
            if(this.rangedUnit.gapTo(this.rangedBuilding) > CLIMB_RANGE) return this.rangedUnit.changeToIdleState()
        } else if(Phaser.Math.Distance.Between(this.rangedUnit.x, this.rangedUnit.y, this.rangedBuilding.x, this.rangedBuilding.y) >= 5)
            return this.rangedUnit.changeToMoveSate(
                this.rangedBuilding.x, 
                this.rangedBuilding.y, 
                ()=>{
                    if(this.rangedBuilding.active)
                        this.rangedUnit.changeToOnRangedBuildingState(this.rangedBuilding, true)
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
            const {x, y} = this.rangedBuilding.getNearPosition(this.rangedUnit.body!.halfHeight + 5)
            return this.rangedUnit.changeToMoveSate(x, y)
        }
        this.rangedUnit.onRangedBuildingPostion = onRangedBuildingPostion
        this.rangedBuilding.addUnit(this.rangedUnit)
    }
    /** Shoots at enemies that come into range. */
    update(): void {
        this.lookout ??= new Lookout(this.rangedUnit)
        if(this.rangedUnit.isHealer() || !this.rangedUnit.onRangedBuildingPostion || !this.lookout.isDue()) return
        if(this.rangedUnit.resumeOrder()) return
        const target = this.rangedUnit.findEnemyInRange()
        if(target) this.rangedUnit.changeToOnRangedBuildingUseAbility(target, this.rangedBuilding, true)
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

    /** Stands by for `delay` (ms), then uses the ability on the target if it still can. */
    protected useAbilityAfter(delay: number){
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
        }, delay)
    }

    constructor(
        protected unit: RangedUnit, 
        protected target: Entity | undefined,
        public rangedBuilding: RangedBuilding,
        protected isFindNewTarget = false
    ) {
        this.shootArrowCallback = (animation, frame) => {
            if(!this.unit.isValidTarget(this.target)) 
                return this.handleCannotUseAbilityOnTarget()
            if(frame.index != unit.getLaunchFrame()) return

            this.unit.launchProjectile(this.target!)
            this.unit.startAbilityCooldown(restOfAnimation(animation, frame))
            this.unit.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
        }

        this.useAbilityCompleCallback = () => {
            if(!this.unit.isValidTarget(this.target))
                return this.handleCannotUseAbilityOnTarget()

            if(!this.unit.isTargetInRange(this.target))
                return this.handleTargetNotInRange()

            if(!this.unit.canUseAbility(this.target!))
                return this.handleCannotUseAbilityOnTarget()

            this.useAbilityAfter(this.unit.getUseAbilityDelay())
        }
    }

    getTarget(): Entity | undefined{
        return this.target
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
        if(this.unit.resumeOrder()) return
        if(!this.target || !(this.isFindNewTarget || this.unit.hasOrderedTarget()))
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
            const cooldown = this.unit.getAbilityCooldown()
            if(cooldown > 0) return this.useAbilityAfter(cooldown)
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
