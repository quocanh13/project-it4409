import * as Phaser from 'phaser';
import { MONK_SPRITESHEETS } from '../../configs/spritesheets/units/monk';
import { MONK_ANIMATIONS } from '../../configs/animations/units/monk';
import { MonkColor } from '../../types/units';
import { HEAL_SPRITESHEET } from '../../configs/spritesheets/effects/heal';
import { HEAL_ANIMATION } from '../../configs/animations/effects/heal';
import { MONK_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Units';
import { GameScene } from '../../scenes/GameScene';

export class Monk extends Unit {
    protected hp = MONK_PROPERTIES.MAX_HP
    protected damage = MONK_PROPERTIES.DAMAGE
    protected speed = MONK_PROPERTIES.SPEED
    private color!: MonkColor

    private targetX?: number
    private targetY?: number
    isHealing: boolean = false
    isMoving: boolean = false

    private healTarget?: Phaser.Physics.Arcade.Sprite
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
        gameScene.units.add(this)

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
        this.scene.physics.moveTo(this, x, y, this.speed);
    }

    heal(target: Phaser.Physics.Arcade.Sprite){
        if (!this.isTargetInRange(target, MONK_PROPERTIES.ATTACK_RANGE)) return

        this.cancelHeal()

        this.isHealing = true
        this.healTarget = target

        this.isMoving = false
        this.targetX = undefined
        this.targetY = undefined
        this.setVelocity(0, 0)

        const healKey = MONK_ANIMATIONS[this.color]["HEAL"].key

        this.healCompleteCallback = (animation) => {
            if (!this.isHealing) return
            if (animation.key !== healKey) return

            if (!this.healTarget?.active) {
                this.cancelHeal()
                return
            }

            this.startHealCycle()
        }

        this.on(
            Phaser.Animations.Events.ANIMATION_COMPLETE,
            this.healCompleteCallback
        )
        this.startHealCycle()
    }

    private startHealCycle(){
        if (!this.isHealing || !this.healTarget) return

        if (!this.isTargetInRange(this.healTarget, MONK_PROPERTIES.ATTACK_RANGE)) {
            this.cancelHeal()
            return
        }

        this.play(MONK_ANIMATIONS[this.color]["HEAL"].key, true)

        this.healEffect?.destroy()

        const healEffect = this.scene.add.sprite(
            this.healTarget.x,
            this.healTarget.y,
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
    }

    cancelHeal(){
        const wasHealing = this.isHealing

        this.isHealing = false
        this.healTarget = undefined

        if (this.healCompleteCallback) {
            this.off(
                Phaser.Animations.Events.ANIMATION_COMPLETE,
                this.healCompleteCallback
            )
            this.healCompleteCallback = undefined
        }

        if (this.healEffect) {
            this.healEffect.destroy()
            this.healEffect = undefined
        }

        if (wasHealing && !this.isMoving) {
            this.idle()
        }
    }

    update(){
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

    useAbility(target: Unit): void {
        this.heal(target)
    }
}
