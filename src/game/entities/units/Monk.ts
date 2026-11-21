import * as Phaser from 'phaser';
import { MONK_SPRITESHEETS, MONK_BASE_SPRITESHEET } from '../../configs/spritesheets/units/monk';
import { MONK_ANIMATIONS } from '../../configs/animations/units/monk';
import { MonkColor } from '../../types/units';
import { HEAL_SPRITESHEET } from '../../configs/spritesheets/effects/heal';
import { HEAL_ANIMATION } from '../../configs/animations/effects/heal';
import { MONK_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { Entity } from '../Entity';
import { MONK_HP_BAR } from '../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../types/configs';
import { MonkUseAbilityState } from './states/MonkState';

export class Monk extends Unit {
    protected hp = MONK_PROPERTIES.MAX_HP
    private color!: MonkColor

    private healTarget?: Unit
    private healEffect?: Phaser.GameObjects.Sprite

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        factionId: number,
        color: MonkColor
    ) {
        super(scene, x, y, factionId);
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

    isValidTarget(target: Entity): boolean {
        if(!target.active) return false
        if(!(target instanceof Unit)) return false
        return target.factionId == this.factionId
    }

    useAbilityOnTarget(target: Entity): boolean {
        if(!(target instanceof Unit)) return true

        this.healTarget = target
        this.healEffect?.destroy()

        const healEffect = this.scene.add.sprite(
            target.x,
            target.y,
            HEAL_SPRITESHEET.key
        )
        this.healEffect = healEffect

        healEffect.setScale(HEAL_SPRITESHEET.scale)
        healEffect.play(HEAL_ANIMATION.key)
        healEffect.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            if (this.healEffect === healEffect) {
                this.healEffect = undefined
            }
            healEffect.destroy()
        })

        target.takeHealing(MONK_PROPERTIES.DAMAGE)
        return false
    }

    cancelHeal(){
        this.healEffect?.destroy()
        this.healEffect = undefined
        this.healTarget = undefined
        this.changeToIdleState()
    }
    helpAlly(ally: Unit, _enemy: Unit): void {
        this.changeToUseAbilityState(ally, true, false)
    }
    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false): void {
        const useAbilityState = new MonkUseAbilityState(this, target, isChaseTarget, isFindNewTarget)
        this.changeState(useAbilityState)
    }
    update(){
        super.update()
        if (this.healEffect && this.healTarget) {
            this.healEffect.setPosition(this.healTarget.x, this.healTarget.y)
        }
    }
}
