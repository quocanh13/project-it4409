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
import { randomInt } from '../../../utils/random';

export class Monk extends RangedUnit {
    protected hp = MONK_PROPERTIES.MAX_HP
    formationTier = MONK_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "MONK" as const }
    private color!: MonkColor

    private healTarget?: Unit
    private healEffect?: MonkHeal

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
        this.healTarget = target as Unit
        this.healEffect?.destroy()

        this.healEffect = new MonkHeal(
            this.scene,
            target.x,
            target.y,
            target.getWidth(),
            target.getHeight()
        )

        return this.healTarget.takeHealing(MONK_PROPERTIES.DAMAGE)
    }

    canCounter(_attacker: Unit): boolean {
        return false
    }
    cancelHeal(){
        this.healEffect?.destroy()
        this.healEffect = undefined
        this.healTarget = undefined
        this.changeToIdleState()
    }
    canHelp(ally: Entity, _enemy: Unit): boolean {
        // A healing Monk does not abandon its patient and cannot heal a building
        return ally instanceof Unit && this.unitState instanceof IdleState
    }
    helpAlly(ally: Entity, _enemy: Unit): void {
        if(!(ally instanceof Unit)) return
        this.changeToUseAbilityState(ally, true, false)
    }
    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false): void {
        const useAbilityState = new MonkUseAbilityState(this, target, isChaseTarget, isFindNewTarget)
        this.changeState(useAbilityState)
    }
    update(){
        super.update()
        if(!this.healEffect) return

        if(!this.healEffect.active){
            this.healEffect = undefined
            return
        }

        if(this.healTarget)
            this.healEffect.setPosition(this.healTarget.x, this.healTarget.y)
    }
}
