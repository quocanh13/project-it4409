import * as Phaser from "phaser"
import { ApproachingTargetState } from "./UnitState";

export class MeleeApproachingTargetState extends ApproachingTargetState{
    enter(): void {
        const unitBody = this.unit.body as Phaser.Physics.Arcade.Body
        const targetBody = this.target.body as Phaser.Physics.Arcade.Body
        const offset = this.unit.getUseAbilityRange() - 1

        // Approach the side the attacker is currently on
        const isApproachingFromLeft = this.unit.x <= this.target.x

        // Stop so the gap between the attacker edge and the target edge is attackRange - 1
        const destinationCenterX = isApproachingFromLeft
            ? targetBody.x - offset - unitBody.width / 2
            : targetBody.x + targetBody.width + offset + unitBody.width / 2
        const destinationCenterY = targetBody.center.y

        // ApproachingTargetState.update() measures from the body center
        this.x = destinationCenterX
        this.y = destinationCenterY

        // moveStraightTo() receives the game object position, not the body center
        const spriteX = this.x - (unitBody.center.x - this.unit.x)
        const spriteY = this.y - (unitBody.center.y - this.unit.y)

        this.unit.faceToward(this.target.x)
        this.unit.moveStraightTo(spriteX, spriteY)
    }

    update(): void {
        const unitBody = this.unit.body as Phaser.Physics.Arcade.Body
        const targetBody = this.target.body as Phaser.Physics.Arcade.Body
        if(!unitBody || !targetBody) return

        const offset = this.unit.getUseAbilityRange() - 1
        const isApproachingFromLeft = this.x <= targetBody.center.x

        // Stop as soon as the attacker edge reaches the expected offset (allowing the frame overshoot),
        // otherwise the unit would keep moving and fly past the target
        const hasArrived = isApproachingFromLeft
            ? unitBody.right >= targetBody.x - offset
            : unitBody.left <= targetBody.x + targetBody.width + offset

        if(hasArrived)
            this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
    }
}
