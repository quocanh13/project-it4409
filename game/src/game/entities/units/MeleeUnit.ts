import { CALL_FOR_HELP_DELAY } from "../../configs/game";
import { deterministicInt } from "../../utils/random";
import { CombatEntity } from "../CombatEntity";
import { Entity } from "../Entity";
import { Building } from "../buildings/Building";
import { RangedUnit } from "./RangedUnit";
import { MeleeApproachingTargetState, MeleeUseAbilityState } from "./states/MeleeUnitState";
import { ApproachingTargetState, IdleState, MoveState, UseAbilityState } from "./states/UnitState";
import { Unit } from "./Unit";

/** How far (px) the unit may be off its place's y (getPlaceY) and still stand beside it. */
const BESIDE_TOLERANCE = 4
/** How far from the centre of its target a unit stands beside it at most, as a share of the target's height. */
export const PLACE_OFF_CENTRE = 0.2

export abstract class MeleeUnit extends Unit{
    /** A melee unit on the ground does not reach flying units: only ranged and other flying units hit them. */
    protected canHit(target: Entity): boolean {
        return !(target instanceof Unit && target.getMovementLayer() === undefined)
    }

    isValidTarget(target?: Entity): boolean {
        return super.isValidTarget(target) && this.canHit(target!)
    }

    canGetTo(target: Entity): boolean {
        return this.canHit(target) && super.canGetTo(target)
    }

    /** Sent at a target it cannot hit, it goes on with what it does. */
    orderTarget(target: Entity): void {
        if(this.canHit(target)) super.orderTarget(target)
    }

    isTargetInRange(
        target?: Entity,
        range?: number
    ): boolean {
        if(!this.body || !target || !target.body) return false

        if(this.altitudeLevel != target.altitudeLevel) return false

        return this.gapTo(target) <= (range || this.getUseAbilityRange())
    }

    /** The y of the unit's place beside a target: at random up to PLACE_OFF_CENTRE above or below the centre of another
     * unit, or only below that of a building, nearer to the ground it stands on. It is always the same for the same
     * two, so the unit does not change its mind on the way, and every page of an online match gets the same. */
    getPlaceY(target: Entity): number {
        const [low, high] = this.networkId < target.networkId ? [this, target] : [target, this]
        const share = deterministicInt(-1000, 1000, `place:${low.networkId}:${high.networkId}`) / 1000 * PLACE_OFF_CENTRE
        // Two units that go for each other: as far as one wants to be above, the other wants to be below.
        const offset = target instanceof Building ? Math.abs(share) : this === low ? share : -share
        return target.y + target.getHeight() * offset
    }

    /** Whether the unit stands where it attacks the target from: beside it, at getPlaceY() and with less than its
     * range between their edges (see MeleeApproachingTargetState). */
    isInAttackPlace(target: Entity): boolean {
        if(!this.isTargetInRange(target)) return false
        const a = this.body!, b = target.body!
        const gap = this.x <= target.x ? b.x - (a.x + a.width) : a.x - (b.x + b.width)
        return gap >= 0 && gap < this.getUseAbilityRange() && Math.abs(this.y - this.getPlaceY(target)) <= BESIDE_TOLERANCE
    }

    protected resolveAttackTarget(target: Entity): Entity{
        if(target instanceof RangedUnit){
            const building = target.getRangedBuilding()
            if(building) return building
        }
        return target
    }

    changeToApproachingTarget(target: Entity, isFindNewTarget = false){
        this.changeState(new MeleeApproachingTargetState(this, this.resolveAttackTarget(target), isFindNewTarget))
    }

    /** A unit that may chase its target first goes to its place beside it. `isInPlace`: it has done so, or found no way
     * there, and attacks from where it is. */
    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false, isInPlace = false): void {
        const goal = this.resolveAttackTarget(target)
        if(isChaseTarget && !isInPlace && this.isValidTarget(goal) && !this.isAlly(goal as CombatEntity) && !this.isInAttackPlace(goal))
            return this.changeToApproachingTarget(goal, isFindNewTarget)
        this.changeState(new MeleeUseAbilityState(this, goal, isChaseTarget, isFindNewTarget))
    }

    canCounter(attacker: Unit): boolean {
        if(this.unitState instanceof MoveState) return false
        if(!attacker.active || !this.canHit(attacker)) return false
        if(attacker.altitudeLevel > this.altitudeLevel) return false
        return true
    }
    takeDamage(attacker: Unit): boolean {
        this.hp -= attacker.getDamage()
        this.updateHpBar()
        if(this.canCallForHelp){
            this.canCallForHelp = false
            this.scene.time.delayedCall(CALL_FOR_HELP_DELAY, () => this.canCallForHelp = true)
            this.callForHelp(this, attacker)
        }
        if(this.hp <= 0){
            this.destroy()
            return true
        }
        if(!this.canCounter(attacker)) return false
        // Somebody on a tower is answered by attacking the tower.
        const enemy = this.resolveAttackTarget(attacker) as CombatEntity
        if(this.unitState instanceof UseAbilityState){
            const target = this.unitState.getTarget()
            if(target instanceof CombatEntity && enemy.getPriorityTier() < target.getPriorityTier() && this.canGetTo(enemy))
                this.changeToUseAbilityState(enemy, true)
        } else {
            // On its way it turns to who hits it, but not to somebody less important than who it is going for:
            // else the two would draw it back and forth.
            const target = this.unitState instanceof ApproachingTargetState ? this.unitState.getTarget() : undefined
            if(target instanceof CombatEntity && target.active && enemy.getPriorityTier() > target.getPriorityTier()) return false
            this.changeToUseAbilityState(enemy, true)
        }

        return false 
    }

    canHelp(_ally: CombatEntity, enemy: Unit): boolean {
        const opponent = this.resolveAttackTarget(enemy) as CombatEntity
        if(!this.canGetTo(opponent)) return false
        if(this.unitState instanceof IdleState) return true
        if(this.unitState instanceof UseAbilityState){
            const target = this.unitState.getTarget()
            if(!(target instanceof CombatEntity)) return false
            return opponent.getPriorityTier() < target.getPriorityTier()
        }
        return false
    }
}
