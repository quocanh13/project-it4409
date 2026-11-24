import { Entity } from "../Entity";
import { FlyingUnit } from "./FlyingUnit";
import { MeleeApproachingTargetState } from "./states/MeleeUnitState";
import { Unit } from "./Unit";

export abstract class MeleeUnit extends Unit{
    canCounter(attacker: Unit): boolean {
        if(!super.canCounter(attacker)) return false
        if(attacker instanceof FlyingUnit) return false
        return true
    }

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
}
