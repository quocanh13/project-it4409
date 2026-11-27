import { Entity } from "../Entity";
import { LaunchProjectileState } from "./states/RangedUnitState";
import { Unit } from "./Unit";

export abstract class RangedUnit extends Unit{
    abstract getLaunchFrame(): number
    abstract launchProjectile(target: Entity): void
    public onTowerPostion: number = 0

    isTargetInRange(
        target?: Entity,
        range?: number
    ): boolean {
        if(!this.body || !target || !target.body) return false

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
    
    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false): void {
        const useAbilityState = new LaunchProjectileState(this, target, isChaseTarget, isFindNewTarget)
        this.changeState(useAbilityState)
    }
}