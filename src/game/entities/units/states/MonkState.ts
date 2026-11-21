import { FactionEntity } from "../../FactionEntity";
import { UseAbilityState } from "./UnitState";

export class MonkUseAbilityState extends UseAbilityState{
    protected canStartUseAbility(): boolean {
        if(this.unit.isValidTarget(this.target)){
            if(!this.unit.isAlly(this.target as FactionEntity)) return false
        }
        return true
    }
}