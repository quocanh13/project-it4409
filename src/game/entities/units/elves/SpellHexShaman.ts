import * as Phaser from 'phaser';
import { SPELL_HEX_SHAMAN_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/spell_hex_shaman';
import { SPELL_HEX_SHAMAN_ANIMATIONS } from '../../../configs/animations/units/elves/spell_hex_shaman';
import { SPELL_HEX_SHAMAN_PROPERTIES } from '../../../configs/properties/units';
import { SPELL_HEX_SHAMAN_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { Entity } from '../../Entity';
import { GameScene } from '../../../scenes/GameScene';
import { RangedUnit } from '../RangedUnit';
import { Unit } from '../Unit';
import { IdleState } from '../states/UnitState';
import { MonkUseAbilityState } from '../states/MonkState';
import { MonkHeal } from '../../../effects/MonkHeal';
import { selectRandomSubset } from '../../../utils/random';

export class SpellHexShaman extends RangedUnit {
    protected hp = SPELL_HEX_SHAMAN_PROPERTIES.MAX_HP
    formationTier = SPELL_HEX_SHAMAN_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "SPELL_HEX_SHAMAN" as const }

    private healEffects: { target: Unit, effect: MonkHeal }[] = []

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number
    ) {
        super(scene, x, y, altitudeLevel, factionId);
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return SPELL_HEX_SHAMAN_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return SPELL_HEX_SHAMAN_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE.size.height * SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE.size.width * SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return SPELL_HEX_SHAMAN_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return SPELL_HEX_SHAMAN_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return SPELL_HEX_SHAMAN_PROPERTIES.ATTACK_DELAY
    }
    getLaunchFrame(): number {
        return 0
    }
    launchProjectile(_target: Entity): void {
        // The spell is applied through MonkHeal effects instead of a projectile
    }
    playIdle(): void {
        this.play(SPELL_HEX_SHAMAN_ANIMATIONS.IDLE.key, true)
    }
    playMove(): void {
        this.play(SPELL_HEX_SHAMAN_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(): void {
        this.play(SPELL_HEX_SHAMAN_ANIMATIONS.TRANSFORMATION_SPELL.key)
    }
    protected getHpBarScale() {
        return SPELL_HEX_SHAMAN_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return SPELL_HEX_SHAMAN_HP_BAR.topDistanceRatio
    }

    isValidTarget(target?: Entity): boolean {
        if(!target || !target.active) return false
        if(!(target instanceof Unit)) return false
        if(target.factionId !== this.factionId) return false
        return !target.isFullHp()
    }
    canUseAbility(target?: Entity): boolean {
        if(!this.isValidTarget(target)) return false
        if(!this.isTargetInRange(target)) return false
        return true
    }
    useAbilityOnTarget(target: Entity): boolean {
        if(!(target instanceof Unit)) return false
        const targets = selectRandomSubset(
            this.getValidHealTargets(target),
            SPELL_HEX_SHAMAN_PROPERTIES.MAX_NUM_TARGET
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
                SPELL_HEX_SHAMAN_PROPERTIES.DAMAGE,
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
        // A healing Spell Hex Shaman does not abandon its patient and cannot heal a building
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
