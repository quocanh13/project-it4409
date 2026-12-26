import { DEPTH } from "../../configs/game";
import { Entity } from "../Entity";
import { MeleeUnit } from "./MeleeUnit";
import type { Unit } from "./Unit";
import { FlyingApproachingTargetState } from "./states/FlyingUnitState";
import { MoveState } from "./states/UnitState";

export abstract class FlyingUnit extends MeleeUnit{
    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number, factionId: number, texture = ""){
        super(scene, x, y, altitudeLevel, factionId, texture)
        this.setDepth(DEPTH.FLYING_UNIT)
    }
    /** Flying units ignore the terrain: they fly straight to their destination. */
    getMovementLayer(): undefined {
        return undefined
    }

    protected canHit(_target: Entity): boolean {
        return true
    }

    /** It attacks at any height: its own altitudeLevel is that of the ground below it (GameMap.syncAltitudes), often
     * lower than that of a target at the edge of a plateau. */
    protected canAttackAtAltitude(_target: Entity): boolean{
        return true
    }

    /** It comes from above, so it reaches the roof of a building. */
    protected getTopOf(target: Entity): number {
        return target.body!.y
    }

    canCounter(attacker: Unit): boolean {
        // Unlike a unit on the ground it also answers attackers that stand higher.
        return attacker.active && !(this.unitState instanceof MoveState) && this.canAttackAtAltitude(attacker)
    }

    isTargetInRange(
        target?: Entity,
        range?: number
    ): boolean {
        if(!this.body || !target || !target.body) return false

        if(!this.canAttackAtAltitude(target)) return false

        return this.gapTo(target) <= (range || this.getUseAbilityRange())
    }

    /** It comes from above and has places of its own (FlyingApproachingTargetState). */
    isInAttackPlace(target: Entity): boolean {
        return this.isTargetInRange(target)
    }

    changeToApproachingTarget(target: Entity, isFindNewTarget = false){
        this.changeState(new FlyingApproachingTargetState(this, target, isFindNewTarget))
    }
}
