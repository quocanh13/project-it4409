import { CALL_FOR_HELP_DELAY } from "../../configs/game";
import { CombatEntity } from "../CombatEntity";
import { Entity } from "../Entity";
import { RangedUnit } from "./RangedUnit";
import { MeleeApproachingTargetState, MeleeUseAbilityState } from "./states/MeleeUnitState";
import { ApproachingTargetState, IdleState, MoveState, UseAbilityState } from "./states/UnitState";
import { Unit } from "./Unit";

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
    orderTarget(target: Entity, hold = true): void {
        if(this.canHit(target)) super.orderTarget(target, hold)
    }

    isTargetInRange(
        target?: Entity,
        range?: number
    ): boolean {
        if(!this.body || !target || !target.body) return false

        if(this.altitudeLevel != target.altitudeLevel) return false

        return this.gapTo(target) <= (range || this.getUseAbilityRange())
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

    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false): void {
        const newState = new MeleeUseAbilityState(this, this.resolveAttackTarget(target), isChaseTarget, isFindNewTarget)
        this.changeState(newState)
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
        if(!this.canCounter(attacker) || this.isFollowingAttackOrder()) return false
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
        if(this.isFollowingAttackOrder()) return false
        if(this.unitState instanceof UseAbilityState){
            const target = this.unitState.getTarget()
            if(!(target instanceof CombatEntity)) return false
            return opponent.getPriorityTier() < target.getPriorityTier()
        }
        return false
    }
}
