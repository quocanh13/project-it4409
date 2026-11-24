import * as Phaser from "phaser"
import { ApproachingTargetState } from "./UnitState";

export class FlyingApproachingTargetState extends ApproachingTargetState{
    private isApproachingFromLeft = false

    enter(): void {
        const unitBody = this.unit.body as Phaser.Physics.Arcade.Body
        const targetBody = this.target.body as Phaser.Physics.Arcade.Body

        this.isApproachingFromLeft = this.unit.x <= this.target.x
        this.x = this.isApproachingFromLeft
            ? targetBody.x
            : targetBody.x + targetBody.width
        this.y = targetBody.y - unitBody.height / 2

        const spriteX = this.x - (unitBody.center.x - this.unit.x)
        const spriteY = this.y - (unitBody.center.y - this.unit.y)

        this.unit.faceToward(spriteX)
        this.unit.moveStraightTo(spriteX, spriteY)
    }

    update(): void {
        const unitBody = this.unit.body as Phaser.Physics.Arcade.Body
        const targetBody = this.target.body as Phaser.Physics.Arcade.Body
        if(!unitBody || !targetBody) return

        if(!this.unit.isTargetInRange(this.target)) return

        const tolerance = 2
        const hasReachedCorner = this.isApproachingFromLeft
            ? unitBody.center.x >= this.x - tolerance
            : unitBody.center.x <= this.x + tolerance
        const isAboveTarget = unitBody.center.y <= this.y + tolerance

        if(hasReachedCorner && isAboveTarget)
            this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
    }
}
