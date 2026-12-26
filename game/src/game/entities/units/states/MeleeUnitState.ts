import * as Phaser from "phaser"
import { ApproachingTargetState, followPath, UseAbilityState } from "./UnitState"
import { deterministicInt } from "../../../utils/random"
import { Unit } from "../Unit"
import { Entity } from "../../Entity"
import { Building } from "../../buildings/Building"
import { Resource } from "../../resources/Resource"
import { CombatEntity } from "../../CombatEntity"
import { GameScene } from "../../../scenes/GameScene"
import type { PathPoint } from "../../../terrains/GameMap"
import type { MeleeUnit } from "../MeleeUnit"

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
            // Clear the velocity left by the approach state, so the unit attacks standing still.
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
/** How far (px) the target may move before the unit looks for a new way to it. */
const TARGET_MOVED = 12

/**
 * The way to a target. It is attacked from beside it: from the left or the right, whichever side the unit is on, at
 * MeleeUnit.getPlaceY and with half the attack range between their edges. When something stands on that place, the unit
 * takes the other side; when both are taken, it attacks from wherever the target comes into range.
 */
export class MeleeApproachingTargetState extends ApproachingTargetState {
    private retries = 0
    /** Whether the way leads to a place beside the target. */
    private hasPlace = false

    constructor(protected unit: MeleeUnit, target: Entity, isFindNewTarget = false){
        super(unit, target, isFindNewTarget)
    }

    enter(): void {
        this.lookForWay()
        if (this.path.length === 0) return this.stopShort()
        this.pathIndex = followPath(this.unit, this.path, this.pathIndex)
    }

    update(): void {
        if(!this.target.active) return this.attack()
        if(this.hasPlace ? this.unit.isInAttackPlace(this.target) : this.unit.isTargetInRange(this.target))
            return this.attack()

        const moved = Phaser.Math.Distance.Between(this.targetX, this.targetY, this.target.x, this.target.y)
        if(moved > TARGET_MOVED) this.lookForWay()
        this.pathIndex = followPath(this.unit, this.path, this.pathIndex)
        if (this.pathIndex === -2) {
            this.lookForWay()
            if (this.path.length === 0) this.stopShort()
        } else if (this.pathIndex === -1) {
            const { velocity } = this.target.body as Phaser.Physics.Arcade.Body
            const isTargetMoving = velocity.x !== 0 || velocity.y !== 0
            // Behind a target that walks on, the unit never gets level with it: near enough will do.
            if (this.unit.isTargetInRange(this.target) && (isTargetMoving || moved < 1)) return this.attack()
            // Only ways that lead nowhere count, not those that the target walked away from.
            if (moved < 1 && ++this.retries > MAX_RETRIES) return this.unit.changeToIdleState()
            this.lookForWay()
            if (this.path.length === 0) this.stopShort()
        }
    }

    private attack(){
        this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget, true)
    }

    /** There is no way: the unit attacks if it can from here. */
    private stopShort(){
        if(this.unit.isTargetInRange(this.target)) this.attack()
        else this.unit.changeToIdleState()
    }

    private lookForWay(){
        this.targetX = this.target.x
        this.targetY = this.target.y
        this.path = this.findWayBeside(this.target)
        this.pathIndex = this.path.length > 1 ? 1 : 0
    }

    private findWayBeside(target: Entity): PathPoint[] {
        const map = (this.unit.scene as GameScene).gameMap
        // Two units on the very same x take different sides, or they would run after each other.
        const isOnLeft = this.unit.x === target.x ? this.unit.networkId < target.networkId : this.unit.x < target.x
        const y = this.unit.getPlaceY(target)
        const distance = target.body!.halfWidth + this.unit.body!.halfWidth + this.unit.getUseAbilityRange() / 2
        for(const side of isOnLeft ? [-1, 1] : [1, -1]){
            const x = target.x + side * distance
            // Over water (level -1) a unit keeps the level it has.
            const level = map.getAltitudeLevelAt(x, y)
            if(level >= 0 && level !== target.altitudeLevel) continue
            const path = this.findPath(x, y)
            const end = path[path.length - 1]
            if(end && end.x === x && end.y === y){
                this.hasPlace = true
                return path
            }
        }
        this.hasPlace = false
        if(target instanceof Unit) return this.findPath(target.x, target.y)
        // The way leads to where the building or resource stands on the ground: to its side, and when that ended too far from it,
        // to its foot, then to its other side.
        const attempt = this.retries % 3
        if(attempt === 1) return this.findPath(target.x, target.y + target.body!.halfHeight)
        return this.findWayNear(attempt === 2)
    }

    /** To the lower part of the side of the target. */
    private findWayNear(isOtherSide = false): PathPoint[] {
        const { x, y, body } = this.target
        const gap = body!.halfWidth + this.unit.body!.halfWidth + 1
        return this.findPath(
            (x > this.unit.x) !== isOtherSide ? x - gap : x + gap,
            y + deterministicInt(body!.halfHeight*0.3, body!.halfHeight*0.9, `approach:${this.unit.networkId}:${this.target.networkId}`)
        )
    }

    private findPath(x: number, y: number): PathPoint[] {
        return (this.unit.scene as GameScene).gameMap.findPath(this.unit.x, this.unit.y, x, y, this.unit.getMovementLayer(), false)
    }
}
