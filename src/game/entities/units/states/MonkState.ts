import { CombatEntity } from "../../CombatEntity";
import { UseAbilityState } from "./UnitState";

export class MonkUseAbilityState extends UseAbilityState{
    protected canStartUseAbility(): boolean {
        if(this.unit.isValidTarget(this.target)){
            if(!this.unit.isAlly(this.target as CombatEntity)) return false
        }
        return true
    }
}