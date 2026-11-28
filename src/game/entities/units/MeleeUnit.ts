import { CALL_FOR_HELP_DELAY } from "../../configs/game";
import { CombatEntity } from "../CombatEntity";
import { Entity } from "../Entity";
import { RangedUnit } from "./RangedUnit";
import { MeleeApproachingTargetState, MeleeUseAbilityState } from "./states/MeleeUnitState";
import { OnRangedBuildingState, OnRangedBuildingUseAbilityState } from "./states/RangedUnitState";
import { IdleState, MoveState, UseAbilityState } from "./states/UnitState";
import { Unit } from "./Unit";

export abstract class MeleeUnit extends Unit{
    isTargetInRange(
        target?: Entity,
        range?: number
    ): boolean {
        if(!this.body || !target || !target.body) return false

        if(this.altitudeLevel != target.altitudeLevel) return false

        range = range? range : this.getUseAbilityRange()

        const targetTop = target.body.y
        const targetBottom = target.body.y + target.body.height
        if(this.body.center.y < targetTop || this.body.center.y > targetBottom) return false

        const gapX = Math.max(
            0,
            target.body.x - (this.body.x + this.body.width),
            this.body.x - (target.body.x + target.body.width)
        )
        return gapX <= range
    }

    changeToApproachingTarget(target: Entity, isFindNewTarget = false){
        this.changeState(new MeleeApproachingTargetState(this, target, isFindNewTarget))
    }

    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false): void {
        const newState = new MeleeUseAbilityState(this, target, isChaseTarget, isFindNewTarget)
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
        if(!this.canCounter(attacker)) return false
        if(attacker instanceof RangedUnit && attacker.unitState instanceof OnRangedBuildingUseAbilityState){
            if(this.unitState instanceof UseAbilityState){
                const target = this.unitState.getTarget()
                if(target instanceof CombatEntity && attacker.formationTier < target.formationTier){
                    if(attacker.unitState.rangedBuilding.formationTier < target.formationTier)
                        this.changeToUseAbilityState(attacker.unitState.rangedBuilding)
                }
            }
            else this.changeToUseAbilityState(attacker.unitState.rangedBuilding, true)
            return false 
        }
        if(this.unitState instanceof UseAbilityState){
            const target = this.unitState.getTarget()
            if(target instanceof CombatEntity && attacker.formationTier < target.formationTier){
                this.changeToUseAbilityState(attacker)
            }
        } else this.changeToUseAbilityState(attacker, true)
        return false 
    }
    canHelp(unit: Unit): boolean {
        return this.unitState instanceof IdleState
    }
    public onClick(target: Entity): void {
        if(
            target instanceof RangedUnit && 
            (target.unitState instanceof OnRangedBuildingState || target.unitState instanceof OnRangedBuildingUseAbilityState)
        ) return this.changeToUseAbilityState(target.unitState.rangedBuilding, true, true)
        return this.changeToUseAbilityState(target, true, true)
    }
}
