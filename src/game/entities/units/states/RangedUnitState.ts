import * as Phaser from "phaser"
import { Entity } from "../../Entity";
import { UnitState, UseAbilityState } from "./UnitState";
import { Unit } from "../Unit";
import { Building } from "../../buildings/Building";
import { Resource } from "../../resources/Resource";
import { CombatEntity } from "../../CombatEntity";
import { RangedUnit } from "../RangedUnit";
import { Tower } from "../../buildings/Tower";
import { DEPTH } from "../../../configs/game";

export class LaunchProjectileState extends UseAbilityState{
    protected useAbilityCompleCallback?: () => void
    private shootArrowCallback?:(
        animation: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
    )=>void

    constructor(
        protected unit: RangedUnit, 
        protected target: Entity | undefined,
        protected isChaseTarget = false,
        protected isFindNewTarget = false
    ) {
        super(unit, target, isChaseTarget, isFindNewTarget)
        this.target = target

        this.shootArrowCallback = (_animation, frame) => {
            if(!this.unit.isValidTarget(this.target)) 
                return this.handleCannotUseAbilityOnTarget()
            if(frame.index != unit.getLaunchFrame()) return

            this.unit.launchProjectile(this.target!)
            this.unit.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
        }

        this.useAbilityCompleCallback = () => {
            if(!this.unit.isValidTarget(this.target))
                return this.handleCannotUseAbilityOnTarget()

            if(!this.unit.isTargetInRange(this.target))
                return this.handleTargetNotInRange()

            if(!this.unit.canUseAbility(this.target!))
                return this.handleCannotUseAbilityOnTarget()

            this.unit.faceToward(this.target!.x)
            this.unit.playIdle()

            this.timer = setTimeout(()=> {
                if(!this.unit.isValidTarget(this.target))
                    return this.handleCannotUseAbilityOnTarget()

                if(!this.unit.isTargetInRange(this.target))
                    return this.handleTargetNotInRange()

                if(!this.useAbilityCompleCallback || !this.shootArrowCallback || !this.unit.canUseAbility(this.target!)) 
                    return this.handleCannotUseAbilityOnTarget()
                this.unit.playUseAbility()

                this.unit.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
                this.unit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
            }, this.unit.getUseAbilityDelay())
            
        }
    }

    protected handleTargetNotInRange(){
        if(!this.target) return this.unit.changeToIdleState()
        if(this.isChaseTarget) 
            return this.unit.changeToApproachingTarget(this.target, this.isFindNewTarget)
        else 
            return this.unit.changeToIdleState()
    }

    protected handleCannotUseAbilityOnTarget(){
        if(!this.target) return
        if(!this.isFindNewTarget) return this.unit.changeToIdleState()
        let targetType: typeof Entity | typeof Unit | typeof Building | typeof Resource
        if(this.target instanceof Unit) 
            targetType = Unit
        else if(this.target instanceof Building)
            targetType = Building
        else 
            targetType = Unit
        const target = this.unit.findTarget(targetType, this.target)

        if(target) return this.unit.changeToUseAbilityState(target, this.isChaseTarget, this.isFindNewTarget)
        else return this.unit.changeToIdleState()
    }

    enter(){
        if(this.unit.isValidTarget(this.target)){
            if(this.unit.isAlly(this.target as CombatEntity)) return this.unit.changeToIdleState()
        }

        if(!this.unit.isValidTarget(this.target))
            return this.handleCannotUseAbilityOnTarget()

        if(!this.unit.isTargetInRange(this.target))
            return this.handleTargetNotInRange()

        if(!this.useAbilityCompleCallback || !this.shootArrowCallback) 
            return this.unit.changeToIdleState()

        if(this.unit.canUseAbility(this.target)) {
            this.unit.faceToward(this.target!.x)
            this.unit.playUseAbility()

            this.unit.on(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
            this.unit.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        } else 
            return this.handleCannotUseAbilityOnTarget()
    }
    update(){
    }
    exit(){
        if(this.timer) clearTimeout(this.timer)
        this.timer = undefined

        if(this.useAbilityCompleCallback) this.unit.off(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
        if(this.shootArrowCallback) this.unit.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)

        this.target = undefined
        this.useAbilityCompleCallback = undefined
        this.shootArrowCallback = undefined
    }
    
}

export class OnTowerState implements UnitState{
    constructor(
        protected rangedUnit: RangedUnit,
        protected tower: Tower
    ){}

    enter(): void {
        if(Phaser.Math.Distance.Between(this.rangedUnit.x, this.rangedUnit.y, this.tower.x, this.tower.y) >= 5)
            return this.rangedUnit.changeToMoveSate(this.tower.x, this.tower.y)
        const onTowerPostion = this.tower.getOnTower()
        this.rangedUnit.setPosition()
        this.rangedUnit.setDepth(this.tower.depth + 1)
        if(onTowerPostion == 1)
            this.rangedUnit.setPosition(this.tower.x, this.tower.y - this.tower.body!.halfHeight/2)
        else if(onTowerPostion == 2)
            this.rangedUnit.setPosition(this.tower.x + this.tower.body!.halfWidth/4, this.tower.y - this.tower.body!.halfHeight/4)
        else if(onTowerPostion == 3)
            this.rangedUnit.setPosition(this.tower.x - this.tower.body!.halfWidth/4, this.tower.y - this.tower.body!.halfHeight/4)
        else{
            return this.rangedUnit.changeToMoveSate(this.tower.x - this.tower.body!.width, this.tower.y + this.tower.body!.halfHeight)
        }
        this.rangedUnit.onTowerPostion = onTowerPostion
    }
    update(time?: number, delta?: number): void {

    }
    exit(): void {
        this.tower.returnPosition(this.rangedUnit.onTowerPostion)
        this.rangedUnit.onTowerPostion = 0
        this.rangedUnit.setDepth(DEPTH.UNIT)
    }
    
}
