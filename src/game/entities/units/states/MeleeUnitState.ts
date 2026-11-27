import * as Phaser from "phaser"
import { ApproachingTargetState } from "./UnitState";

export class MeleeApproachingTargetState extends ApproachingTargetState{
    enter(): void {
        // const unitBody = this.unit.body as Phaser.Physics.Arcade.Body
        // const targetBody = this.target.body as Phaser.Physics.Arcade.Body
        // const offset = this.unit.getUseAbilityRange() - 1

        // const isApproachingFromLeft = this.unit.x <= this.target.x

        // const destinationCenterX = isApproachingFromLeft
        //     ? targetBody.x - offset - unitBody.width / 2
        //     : targetBody.x + targetBody.width + offset + unitBody.width / 2
        // const destinationCenterY = targetBody.center.y

        // this.x = destinationCenterX
        // this.y = destinationCenterY

        // const spriteX = this.x - (unitBody.center.x - this.unit.x)
        // const spriteY = this.y - (unitBody.center.y - this.unit.y)

        // this.unit.faceToward(spriteX)
        // this.unit.moveStraightTo(spriteX, spriteY)
    }

    update(): void {
        if(!this.target.active) return this.unit.changeToIdleState()

        const unitBody = this.unit.body as Phaser.Physics.Arcade.Body
        const targetBody = this.target.body as Phaser.Physics.Arcade.Body
        const offset = this.unit.getUseAbilityRange() - 1

        const isApproachingFromLeft = this.unit.x <= this.target.x

        const destinationCenterX = isApproachingFromLeft
            ? targetBody.x - offset - unitBody.width / 2
            : targetBody.x + targetBody.width + offset + unitBody.width / 2
        const destinationCenterY = targetBody.center.y

        if(this.x != destinationCenterX || this.y != destinationCenterY){
            this.x = destinationCenterX
            this.y = destinationCenterY
            const spriteX = this.x - (unitBody.center.x - this.unit.x)
            const spriteY = this.y - (unitBody.center.y - this.unit.y)
            console.log(spriteX, spriteY, destinationCenterX, destinationCenterY)
            this.unit.faceToward(spriteX)
            this.unit.moveStraightTo(spriteX, spriteY)
        }

        const hasArrived = isApproachingFromLeft
            ? unitBody.right >= targetBody.x - offset
            : unitBody.left <= targetBody.x + targetBody.width + offset

        if(hasArrived)
            this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
    }
}
