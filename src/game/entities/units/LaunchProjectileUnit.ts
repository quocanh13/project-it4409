import { Entity } from "../Entity";
import { LaunchProjectileState } from "./states/LaunchProjectileState";
import { Unit } from "./Unit";

export abstract class LaunchProjectileUnit extends Unit{
    abstract getLaunchFrame(): number
    abstract launchProjectile(target: Entity): void

    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false): void {
        const useAbilityState = new LaunchProjectileState(this, target, isChaseTarget, isFindNewTarget)
        this.changeState(useAbilityState)
    }
}