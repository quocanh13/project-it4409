import type { GameScene } from "../../../scenes/GameScene"
import * as Phaser from "phaser"
import { ApproachingTargetState } from "./UnitState";
import { FlyingUnit } from "../FlyingUnit";

export class FlyingApproachingTargetState extends ApproachingTargetState{
    private destinationX = 0
    private destinationY = 0
    private cornerX = 0
    private cornerY = 0
    private isApproachingFromLeft = false

    enter(): void {
        if (!this.target.active || !this.target.body) return this.unit.changeToIdleState()
        this.refreshDestination()
        this.unit.moveStraightTo(this.destinationX, this.destinationY)
    }

    update(): void {
        if (!this.target.active || !this.target.body)
            return this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
        if (Phaser.Math.Distance.Between(this.targetX, this.targetY, this.target.x, this.target.y) > 8)
            this.refreshDestination()

        const unitBody = this.unit.body as Phaser.Physics.Arcade.Body
        const tolerance = Math.max(3, this.unit.getSpeed() * (this.unit.scene as GameScene).stepMs / 1000 + 1)
        const hasReachedCorner = this.isApproachingFromLeft
            ? unitBody.center.x >= this.cornerX - tolerance
            : unitBody.center.x <= this.cornerX + tolerance
        const isAboveTarget = unitBody.center.y <= this.cornerY + tolerance
        const isInPlace = this.target instanceof FlyingUnit || (hasReachedCorner && isAboveTarget)
        if (isInPlace && this.unit.isTargetInRange(this.target))
            return this.unit.changeToUseAbilityState(this.target, true, this.isFindNewTarget)
        if (Phaser.Math.Distance.Between(this.unit.x, this.unit.y,
            this.destinationX, this.destinationY) <= tolerance)
            return this.unit.changeToIdleState()

        this.unit.faceToward(this.destinationX)
        this.unit.moveTo(this.destinationX, this.destinationY)
    }

    private refreshDestination(): void {
        const unitBody = this.unit.body as Phaser.Physics.Arcade.Body
        const targetBody = this.target.body as Phaser.Physics.Arcade.Body
        this.targetX = this.target.x
        this.targetY = this.target.y
        this.isApproachingFromLeft = this.unit.x <= this.target.x
        this.cornerX = this.isApproachingFromLeft
            ? targetBody.x
            : targetBody.right
        this.cornerY = targetBody.y - unitBody.height / 2
        if (this.target instanceof FlyingUnit) {
            // Beside it, not above: two that fight each other would both climb without end.
            this.cornerX += (this.isApproachingFromLeft ? -1 : 1) * unitBody.width / 2
            this.cornerY = targetBody.center.y
        }
        this.destinationX = this.cornerX - (unitBody.center.x - this.unit.x)
        this.destinationY = this.cornerY - (unitBody.center.y - this.unit.y)
    }
}
