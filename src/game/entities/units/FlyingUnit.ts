import { DEPTH } from "../../configs/game";
import { Entity } from "../Entity";
import { Unit } from "./Unit";
import { FlyingApproachingTargetState } from "./states/FlyingUnitState";

export abstract class FlyingUnit extends Unit{
    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number, factionId: number, texture = ""){
        super(scene, x, y, altitudeLevel, factionId, texture)
        this.setDepth(DEPTH.FLYING_UNIT)
    }
    /** Flying units ignore the terrain: they fly straight to their destination. */
    getMovementLayer(): undefined {
        return undefined
    }

    protected canAttackAtAltitude(target: Entity): boolean{
        return target.altitudeLevel <= this.altitudeLevel
    }

    canCounter(attacker: Unit): boolean {
        if(!super.canCounter(attacker)) return false
        if(!this.canAttackAtAltitude(attacker)) return false
        return true
    }

    isTargetInRange(
        target?: Entity,
        range?: number
    ): boolean {
        if(!this.body || !target || !target.body) return false

        if(!this.canAttackAtAltitude(target)) return false

        range = range? range : this.getUseAbilityRange()
        const selfLeft = this.body.x
        const selfRight = this.body.x + this.body.width
        const selfTop = this.body.y
        const selfBottom = this.body.y + this.body.height

        const targetLeft = target.body.x
        const targetRight = target.body.x + target.body.width
        const targetTop = target.body.y
        const targetBottom = target.body.y + target.body.height

        const gapX = Math.max(0, targetLeft - selfRight, selfLeft - targetRight)
        const gapY = Math.max(0, targetTop - selfBottom, selfTop - targetBottom)

        return Math.hypot(gapX, gapY) <= range
    }

    changeToApproachingTarget(target: Entity, isFindNewTarget = false){
        this.changeState(new FlyingApproachingTargetState(this, target, isFindNewTarget))
    }
}
