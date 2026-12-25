import { CALL_FOR_HELP_DELAY } from "../../configs/game";
import { CombatEntity } from "../CombatEntity";
import { Entity } from "../Entity";
import { RangedUnit } from "./RangedUnit";
import { MeleeApproachingTargetState, MeleeUseAbilityState } from "./states/MeleeUnitState";
import { OnRangedBuildingUseAbilityState } from "./states/RangedUnitState";
import { IdleState, MoveState, UseAbilityState } from "./states/UnitState";
import { Unit } from "./Unit";

export abstract class MeleeUnit extends Unit{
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
        if(!attacker.active) return false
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
        if(attacker instanceof RangedUnit && attacker.unitState instanceof OnRangedBuildingUseAbilityState){
            if(this.unitState instanceof UseAbilityState){
                const target = this.unitState.getTarget()
                if(target instanceof CombatEntity && attacker.formationTier < target.formationTier){
                    const building = attacker.unitState.rangedBuilding
                    if(building.formationTier < target.formationTier && this.canGetTo(building))
                        this.changeToUseAbilityState(building, true)
                }
            }
            else this.changeToUseAbilityState(attacker.unitState.rangedBuilding, true)
            return false 
        }
        if(this.unitState instanceof UseAbilityState){
            const target = this.unitState.getTarget()
            if(target instanceof CombatEntity && attacker.formationTier < target.formationTier && this.canGetTo(attacker)){
                this.changeToUseAbilityState(attacker, true)
            }
        } else this.changeToUseAbilityState(attacker, true)
        return false 
    }
    canHelp(_ally: CombatEntity, enemy: Unit): boolean {
        if(!enemy.isOnRangedBuilding() && !this.canGetTo(enemy)) return false
        if(this.unitState instanceof IdleState) return true
        if(this.isFollowingAttackOrder()) return false
        if(this.unitState instanceof UseAbilityState){
            const target = this.unitState.getTarget()
            if(!(target instanceof CombatEntity)) return false
            return enemy.formationTier < target.formationTier
        }
        return false
    }
}
