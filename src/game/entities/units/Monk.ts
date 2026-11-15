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
    protected attackRange = MONK_PROPERTIES.ATTACK_RANGE
    private color!: MonkColor

    private targetX?: number
    private targetY?: number
    isHealing: boolean = false
    isMoving: boolean = false

    private healTarget?: Unit
    private healEffect?: Phaser.GameObjects.Sprite
    private healCompleteCallback?: (
        animation: Phaser.Animations.Animation
    ) => void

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

    idle(){
        this.play(MONK_ANIMATIONS[this.color]["IDLE"].key, true)
        this.setVelocityX(0)
        this.setVelocityY(0)
    }

    moveTo(x: number, y: number){
        this.cancelHeal()

        this.targetX = x
        this.targetY = y
        this.isMoving = true

        if(this.targetX < this.x) this.setFlipX(true)
        else this.setFlipX(false)

        this.play(MONK_ANIMATIONS[this.color]["RUN"].key, true)
        this.scene.physics.moveTo(this, x, y, MONK_PROPERTIES.SPEED);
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
    protected getHpBarScale() {
        return MONK_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return MONK_HP_BAR.topDistanceRatio
    }

    canUseAbility(target: Entity){
        if(!(target instanceof Unit)) return false
        if(target != this.healTarget || !this.isHealing || !target.active) return false
        if(!this.isTargetInRange(target, this.attackRange)) return false
        return true
    }

    heal(target: Entity){
        if(!this.canUseAbility(target)){
            this.idle()
            this.cancelHeal()
            return
        }

        this.clearHealCallback()

        this.play(MONK_ANIMATIONS[this.color]["HEAL"].key, true)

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

        this.healCompleteCallback = () => {
            this.idle()

            if(!this.canUseAbility(target)) return
            const unit = target as Unit
            unit.takeHealing(MONK_PROPERTIES.DAMAGE)
            const callback = this.healCompleteCallback
            setTimeout(()=>{
                if(this.healCompleteCallback !== callback) return
                this.heal(target)
            }, MONK_PROPERTIES.ATTACK_DELAY)
        }

        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.healCompleteCallback)
    }

    private clearHealCallback(){
        if(!this.healCompleteCallback) return

        this.off(
            Phaser.Animations.Events.ANIMATION_COMPLETE,
            this.healCompleteCallback
        )
        this.healCompleteCallback = undefined
    }

    cancelHeal(){
        this.clearHealCallback()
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

    die(){
        this.destroy()
    }

    update(){
        super.update()
        if (this.isHealing && this.healEffect && this.healTarget) {
            this.healEffect.setPosition(this.healTarget.x, this.healTarget.y)
        }

        if (!this.isMoving) return;

        const distance = Phaser.Math.Distance.Between(
            this.x,
            this.y,
            this.targetX!,
            this.targetY!
        );

        if (distance <= 5) {
            this.setVelocity(0, 0);
            this.isMoving = false;
            this.targetX = undefined
            this.targetY = undefined
            this.idle();
        }
    }

    useAbility(target: Entity): void {
        if(!(target instanceof Unit)) return
        if (!this.isTargetInRange(target, this.attackRange)) return
        if(target == this.healTarget) return
        this.isHealing = true
        this.healTarget = target
        this.heal(target)
    }
}
