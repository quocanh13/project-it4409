import * as Phaser from "phaser"
import { ApproachingTargetState } from "./UnitState";
import { WorldPoint } from "../../../terrains/GameMap";

/**
 * A melee unit walks (along a path, round obstacles) to the left or right side of its target, whichever
 * side it is on, and stops as soon as the target is within its attack range. When that side is crowded,
 * every other attempt tries the other side.
 */
export class MeleeApproachingTargetState extends ApproachingTargetState{
    protected getApproachPoint(): WorldPoint {
        const unitBody = this.unit.body as Phaser.Physics.Arcade.Body
        const targetBody = this.target.body as Phaser.Physics.Arcade.Body
        const offset = this.unit.getUseAbilityRange() - 1

        // Approach the side the attacker is currently on
        const isOnLeft = unitBody.center.x <= targetBody.center.x
        const isApproachingFromLeft = this.attempt % 2 === 0 ? isOnLeft : !isOnLeft

        // Stand so the gap between the attacker edge and the target edge is attackRange - 1
        return {
            x: isApproachingFromLeft
                ? targetBody.x - offset - unitBody.width / 2
                : targetBody.right + offset + unitBody.width / 2,
            y: targetBody.center.y
        }
    }
}
