import * as Phaser from 'phaser';
import { MONK_SPRITESHEETS, MONK_BASE_SPRITESHEET } from '../../../configs/spritesheets/units/soldiers/monk';
import { MONK_ANIMATIONS } from '../../../configs/animations/units/monk';
import { MonkColor } from '../../../types/units';
import { MONK_PROPERTIES } from '../../../configs/properties/units';
import { Unit } from '../Unit';
import { Entity } from '../../Entity';
import { MONK_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { MonkUseAbilityState } from '../states/MonkState';
import { IdleState } from '../states/UnitState';
import { MonkHeal } from '../../../effects/MonkHeal';
import { RangedUnit } from '../RangedUnit';
import { randomInt, selectRandomSubset } from '../../../utils/random';
import { GameScene } from '../../../scenes/GameScene';

export class Monk extends RangedUnit {
    protected hp = MONK_PROPERTIES.MAX_HP
    formationTier = MONK_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "MONK" as const }
    private color!: MonkColor

    private healEffects: { target: Unit, effect: MonkHeal }[] = []

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number,
        color?: MonkColor
    ) {
        super(scene, x, y, altitudeLevel, factionId);
        if(!color){
            const random = randomInt(0, 4)
            if(random == 0) color = "BLACK"
            else if(random == 1) color = "BLUE"
            else if(random == 2) color = "PURPLE"
            else if(random == 3) color = "RED"
            else color = "YELLOW"
        }
        this.color = color
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return MONK_SPRITESHEETS[this.color].IDLE
    }
    getDamage(): number {
        return MONK_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return MONK_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return MONK_BASE_SPRITESHEET.size.height * MONK_BASE_SPRITESHEET.scale
    }
    getWidth(): number {
        return MONK_BASE_SPRITESHEET.size.width * MONK_BASE_SPRITESHEET.scale
    }
    getUseAbilityRange(): number {
        return MONK_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return MONK_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return MONK_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(MONK_ANIMATIONS[this.color]["IDLE"].key, true)
    }
    playMove(){
        this.play(MONK_ANIMATIONS[this.color]["RUN"].key, true)
    }
    playUseAbility(){
        this.play(MONK_ANIMATIONS[this.color]["HEAL"].key, true)
    }
    protected getHpBarScale() {
        return MONK_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return MONK_HP_BAR.topDistanceRatio
    }

    getLaunchFrame(): number {
        return 0
    }
    launchProjectile(target: Entity): void {
    }

    isValidTarget(target: Entity): boolean {
        if(!target.active) return false
        if(!(target instanceof Unit)) return false
        if(target.factionId != this.factionId) return false
        return !target.isFullHp()
    }
    canUseAbility(target: Entity): boolean {
        if(!this.isValidTarget(target)) return false
        if(!this.isTargetInRange(target)) return false
        return true
    }
    useAbilityOnTarget(target: Entity): boolean {
        if(!(target instanceof Unit)) return false
        const targets = selectRandomSubset(
            this.getValidHealTargets(target),
            MONK_PROPERTIES.MAX_NUM_TARGET
        )
        if(targets.length === 0) return false

        let pendingTargets = targets.length
        let allTargetsFullyHealed = true
        for(const healTarget of targets){
            const effect = new MonkHeal(
                this.scene,
                healTarget.x,
                healTarget.y,
                healTarget.getWidth(),
                healTarget.getHeight(),
                healTarget,
                MONK_PROPERTIES.DAMAGE,
                (targetFullyHealed) => {
                    allTargetsFullyHealed = allTargetsFullyHealed && targetFullyHealed
                    pendingTargets--
                    if(pendingTargets > 0 || !allTargetsFullyHealed) return
                    if(!this.active || !(this.unitState instanceof MonkUseAbilityState)) return
                    if(this.getValidHealTargets().length > 0) return
                    const castle = (this.scene as GameScene).gameState.castle
                    this.changeToMoveSate(castle.x, castle.y)
                }
            )
            this.healEffects.push({ target: healTarget, effect })
        }

        return false
    }

    private getValidHealTargets(primaryTarget?: Unit): Unit[] {
        const faction = (this.scene as GameScene).gamePhysics.getFaction(this.factionId)
        const targets = faction.units.getChildren().filter(
            (entity): entity is Unit =>
                entity instanceof Unit &&
                this.isValidTarget(entity) &&
                this.isTargetInRange(entity)
        )
        if(
            primaryTarget &&
            !targets.includes(primaryTarget) &&
            this.isValidTarget(primaryTarget) &&
            this.isTargetInRange(primaryTarget)
        )
            targets.push(primaryTarget)
        return targets
    }

    canCounter(_attacker: Unit): boolean {
        return false
    }
    cancelHeal(){
        for(const { effect } of this.healEffects)
            effect.destroy()
        this.healEffects = []
        this.changeToIdleState()
    }
    canHelp(ally: Entity, _enemy: Unit): boolean {
        // A healing Monk does not abandon its patient and cannot heal a building
        return ally instanceof Unit && this.unitState instanceof IdleState
    }
    helpAlly(ally: Entity, _enemy: Unit): void {
        if(!(ally instanceof Unit)) return
        this.changeToUseAbilityState(ally, true, true)
    }
    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false): void {
        const useAbilityState = new MonkUseAbilityState(this, target, isChaseTarget, isFindNewTarget)
        this.changeState(useAbilityState)
    }
    update(){
        super.update()
        this.healEffects = this.healEffects.filter(({ target, effect }) => {
            if(!effect.active) return false
            effect.setPosition(target.x, target.y)
            return true
        })
    }
}
