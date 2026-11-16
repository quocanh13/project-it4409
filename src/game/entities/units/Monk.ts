import * as Phaser from 'phaser';
import { MONK_SPRITESHEETS, MONK_BASE_SPRITESHEET } from '../../configs/spritesheets/units/monk';
import { MONK_ANIMATIONS } from '../../configs/animations/units/monk';
import { MonkColor } from '../../types/units';
import { HEAL_SPRITESHEET } from '../../configs/spritesheets/effects/heal';
import { HEAL_ANIMATION } from '../../configs/animations/effects/heal';
import { MONK_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { GameScene } from '../../scenes/GameScene';
import { Entity } from '../Entity';
import { MONK_HP_BAR } from '../../ui/hp_bar/config/units';

export class Monk extends Unit {
    protected hp = MONK_PROPERTIES.MAX_HP
    private color!: MonkColor

    isHealing: boolean = false

    private healTarget?: Unit
    private healEffect?: Phaser.GameObjects.Sprite

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        color: MonkColor
    ) {
        const spritesheet = MONK_SPRITESHEETS[color].IDLE
        super(scene, x, y, spritesheet.key);

        this.color = color

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(MONK_ANIMATIONS[color].IDLE)
    }

    moveTo(x: number, y: number){
        this.cancelHeal()
        super.moveTo(x, y)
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
    getAttackRange(): number {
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

    canUseAbility(target: Entity){
        if(!(target instanceof Unit)) return false
        if(target != this.healTarget || !this.isHealing || !target.active) return false
        if(!this.isTargetInRange(target, this.getAttackRange())) return false
        return true
    }

    useAbility(target: Entity){
        if(!this.canUseAbility(target)){
            this.idle()
            this.cancelHeal()
            return
        }

        this.clearUseAbilityCallback()

        this.playUseAbility()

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

        this.useAbilityCompleCallback = () => {
            this.idle()

            if(!this.canUseAbility(target)) return
            const unit = target as Unit
            unit.takeHealing(MONK_PROPERTIES.DAMAGE)
            const callback = this.useAbilityCompleCallback
            setTimeout(()=>{
                if(this.useAbilityCompleCallback !== callback) return
                this.useAbility(target)
            }, MONK_PROPERTIES.ATTACK_DELAY)
        }

        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
    }

    cancelHeal(){
        this.clearUseAbilityCallback()
        this.isHealing = false
        this.healTarget = undefined
    }

    takeDamage(attacker: Unit): boolean {
        this.hp -= attacker.getDamage()
        this.updateHpBar()
        if(this.hp <= 0){
            this.destroy()
            return true
        }
        return false
    }

    update(){
        super.update()
        if (this.isHealing && this.healEffect && this.healTarget) {
            this.healEffect.setPosition(this.healTarget.x, this.healTarget.y)
        }
    }

    interact(target: Entity): void {
        if(!(target instanceof Unit)) return
        if (!this.isTargetInRange(target, this.getAttackRange())) return
        if(target == this.healTarget) return
        this.isHealing = true
        this.healTarget = target
        this.useAbility(target)
    }
}
