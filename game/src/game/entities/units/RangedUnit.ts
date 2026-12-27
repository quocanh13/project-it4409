import { CALL_FOR_HELP_DELAY } from "../../configs/game";
import { OnRangedBuildingPostion } from "../../types/buildings";
import { Building } from "../buildings/Building";
import { RangedBuilding } from "../buildings/RangedBuilding";
import { Tower } from "../buildings/Tower";
import { CombatEntity } from "../CombatEntity";
import { Entity } from "../Entity";
import { RangedUseAbilityState, OnRangedBuildingState, OnRangedBuildingUseAbilityState, RangedUnitApproachTargetState} from "./states/RangedUnitState";
import { ApproachingTargetState, IdleState, MoveState, UseAbilityState } from "./states/UnitState";
import { Unit } from "./Unit";

export abstract class RangedUnit extends Unit{
    abstract getLaunchFrame(): number
    abstract launchProjectile(target: Entity): void
    public onRangedBuildingPostion: OnRangedBuildingPostion | undefined = undefined

    isTargetInRange(
        target?: Entity,
        range?: number
    ): boolean {
        if(!this.body || !target || !target.body) return false

        return this.gapTo(target) <= (range || this.getUseAbilityRange())
    }
    
    /** A unit that was sent somewhere goes on when it is hit. Unlike a melee unit it also answers attackers above it. */
    canCounter(attacker: Unit): boolean {
        if(this.unitState instanceof MoveState) return false
        return attacker.active
    }
    takeDamage(attacker: Unit): boolean {
        this.hp -= attacker.getDamage()
        this.updateHpBar()
        if(this.canCallForHelp){
            this.canCallForHelp = false
            this.scene.time.delayedCall(CALL_FOR_HELP_DELAY, () => this.canCallForHelp = true)
            this.callForHelp(this, attacker)
        }
        if(this.hp <= 0){
            this.destroy()
            return true
        }
        if(this.unitState instanceof OnRangedBuildingState || this.unitState instanceof OnRangedBuildingUseAbilityState){
            // It stays on the tower: it only answers who it can hit from there, and like on the ground it only
            // leaves its target for a more important attacker.
            const target = this.unitState instanceof OnRangedBuildingUseAbilityState ? this.unitState.getTarget() : undefined
            if(!this.canCounter(attacker) || !this.isTargetInRange(attacker)) return false
            if(target instanceof CombatEntity && attacker.formationTier >= target.formationTier) return false
            this.changeToOnRangedBuildingUseAbility(attacker, this.unitState.rangedBuilding)
            return false
        }
        if(!this.canCounter(attacker)) return false
        if(this.unitState instanceof UseAbilityState){
            const target = this.unitState.getTarget()
            if(target instanceof CombatEntity && attacker.formationTier < target.formationTier){
                this.changeToUseAbilityState(attacker, true, true)
            }
        } else {
            // On its way too it only turns to somebody more important than who it is going for.
            const target = this.unitState instanceof ApproachingTargetState ? this.unitState.getTarget() : undefined
            if(target instanceof CombatEntity && target.active && attacker.formationTier >= target.formationTier) return false
            this.changeToUseAbilityState(attacker, true, true)
        }
        return false 
    }
    canHelp(_ally: CombatEntity, enemy: Unit): boolean {
        if(!this.canGetTo(enemy)) return false
        if(this.unitState instanceof IdleState) return true
        if(this.unitState instanceof OnRangedBuildingState)
            return this.isTargetInRange(enemy)
        if(this.unitState instanceof OnRangedBuildingUseAbilityState) return false
        // A unit already fighting only switches target for a more important (lower tier) enemy
        if(this.unitState instanceof UseAbilityState){
            const target = this.unitState.getTarget()
            if(!(target instanceof CombatEntity)) return false
            return enemy.formationTier < target.formationTier
        }
        return false
    }
    helpAlly(ally: Entity, enemy: Unit): void {
        if(this.unitState instanceof OnRangedBuildingState){
            const building = this.unitState.rangedBuilding
            if(this.isTargetInRange(enemy))
                this.changeToOnRangedBuildingUseAbility(enemy, building)
            return
        }
        super.helpAlly(ally, enemy)
    }
    /** The nearest enemy unit that the unit hits from where it stands. */
    findEnemyInRange(): Unit | undefined {
        const enemy = this.findNearby()
        return enemy && this.isTargetInRange(enemy) ? enemy : undefined
    }
    /** On a tower it stays there: it only goes back to a target that it hits from there. */
    resumeOrder(): boolean {
        if(this.isOnRangedBuilding() && !this.isTargetInRange(this.orderedTarget)) return false
        return super.resumeOrder()
    }
    getRangedBuilding(): RangedBuilding | undefined{
        const unitState = this.unitState
        if(
            unitState instanceof OnRangedBuildingState ||
            unitState instanceof OnRangedBuildingUseAbilityState
        ) return unitState.rangedBuilding
        return undefined
    }
    isOnRangedBuilding(): boolean{
        return this.getRangedBuilding() !== undefined
    }
    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false): void {
        const useAbilityState = new RangedUseAbilityState(this, target, isChaseTarget, isFindNewTarget)
        this.changeState(useAbilityState)
    }
    private getCurrentBuildingState(building: RangedBuilding):
        OnRangedBuildingState | OnRangedBuildingUseAbilityState | undefined{
        const unitState = this.unitState
        if(
            (unitState instanceof OnRangedBuildingState || unitState instanceof OnRangedBuildingUseAbilityState) &&
            unitState.rangedBuilding === building
        ) return unitState
        return undefined
    }
    /** `hasArrived`: the unit has walked to the building, it gets on from where it is. */
    changeToOnRangedBuildingState(building: RangedBuilding, hasArrived = false){
        if(building.factionId !== this.factionId) return
        if(!building.active) return this.changeToIdleState()
        const onTowerState = new OnRangedBuildingState(this, building, hasArrived)
        const currentState = this.getCurrentBuildingState(building)
        if(!currentState) return this.changeState(onTowerState)

        // The unit is already standing on this building: keep its reserved position
        currentState.exit(false)
        this.unitState = onTowerState
        this.unitState.enter()
    }
    changeToOnRangedBuildingUseAbility(target: Entity, building: RangedBuilding, isFindNewTarget = false){
        if(building.factionId !== this.factionId)
            return this.changeToUseAbilityState(target, true, isFindNewTarget)
        const state = new OnRangedBuildingUseAbilityState(this, target, building, isFindNewTarget)
        const currentState = this.getCurrentBuildingState(building)
        if(!currentState) return this.changeToUseAbilityState(target, true, isFindNewTarget)

        // Keep the reserved position so the unit never steps off the building
        currentState.exit(false)
        this.unitState = state
        this.unitState.enter()
    }
    changeToApproachingTarget(target: Entity, isFindNewTarget: boolean): void {
        const newState = new RangedUnitApproachTargetState(this, target, isFindNewTarget)
        this.changeState(newState)
    }

    public onClick(target: Entity): void {
        if(target instanceof RangedBuilding && target.factionId === this.factionId){
            if(target.isBuilt()) this.changeToOnRangedBuildingState(target)
            return
        }
        if(target instanceof Unit || target instanceof Building){
            if(
                this.unitState instanceof OnRangedBuildingState ||
                this.unitState instanceof OnRangedBuildingUseAbilityState
            )
                return this.changeToOnRangedBuildingUseAbility(target, this.unitState.rangedBuilding, true)
            else
                return this.changeToUseAbilityState(target, true, true)
        }
    }
}