import * as Phaser from 'phaser';
import { ARCHER_SPRITESHEETS, ARCHER_BASE_SPRITESHEET} from '../../configs/spritesheets/units/archer';
import { ARCHER_ANIMATIONS } from '../../configs/animations/units/archer';
import { ArcherColor } from '../../types/units';
import { ArcherArrow } from '../projectiles/ArcherArrow';
import { GameScene } from '../../scenes/GameScene';
import { calculateAlphaByTime } from '../../utils/physic';
import { ARCHER_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { Entity } from '../Entity';
import { ARCHER_HP_BAR } from '../../ui/hp_bar/config/units';

export class Archer extends Unit {
    protected hp = ARCHER_PROPERTIES.MAX_HP
    damage = ARCHER_PROPERTIES.DAMAGE
    private color!: ArcherColor

    private shootArrowCallback?: (
        animation: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
    ) => void;

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        color: ArcherColor
    ) {
        const spritesheet = ARCHER_SPRITESHEETS[color].IDLE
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
        this.play(ARCHER_ANIMATIONS[color].IDLE)
    }

    getDamage(): number {
        return this.damage
    }
    getMaxHp(): number {
        return ARCHER_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return ARCHER_BASE_SPRITESHEET.size.height*ARCHER_BASE_SPRITESHEET.scale
    }
    getWidth(): number {
        return ARCHER_BASE_SPRITESHEET.size.width*ARCHER_BASE_SPRITESHEET.scale
    }
    getAttackRange(): number {
        return ARCHER_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return ARCHER_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return ARCHER_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(ARCHER_ANIMATIONS[this.color]["IDLE"].key, true)
    }
    playMove(){
        this.play(ARCHER_ANIMATIONS[this.color]["RUN"].key, true)
    }
    playUseAbility(){
        this.anims.play(ARCHER_ANIMATIONS[this.color].SHOOT.key, true)
    }
    protected getHpBarScale() {
        return ARCHER_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return ARCHER_HP_BAR.topDistanceRatio
    }

    shootArrow(target: Entity){
        if(!this.canUseAbility(target)) return
        const targetX = this.attackTarget!.body!.x + this.attackTarget!.body!.width / 2
        const targetY = this.attackTarget!.body!.y + this.attackTarget!.body!.height / 2
        const a = calculateAlphaByTime(
            this.x, this.y, targetX, targetY, 
            ArcherArrow.ACCELERATION_Y, ARCHER_PROPERTIES.ARROW_FLYING_DURATION
        )
        if(a == null) throw new Error("calculateAlphaByTime return null")
        new ArcherArrow(this.scene, this, targetX, targetY, a.v, a.alpha);
    }

    useAbility(target: Entity){
        if(this.attackTarget != target || !this.isUsingAbility) return
        if(!this.canUseAbility(target)){
            this.idle()
            this.cancelUseAbility()
            return
        }
        
        const targetX = this.attackTarget!.body!.x + this.attackTarget!.body!.width / 2
        if(targetX < this.body!.x)
            this.setFlipX(true)
        else 
            this.setFlipX(false)

        this.playUseAbility()

        this.shootArrowCallback = (
            animation: Phaser.Animations.Animation,
            frame: Phaser.Animations.AnimationFrame
        ) => {
            if(animation.key != ARCHER_ANIMATIONS[this.color].SHOOT.key) return;
            if(this.attackTarget != target || !this.isUsingAbility) return

            if(this.shootArrowCallback) this.once(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)

            if(frame.index == 6){
                this.shootArrow(target)
            }
        }

        this.useAbilityCompleCallback = (
            _animation: Phaser.Animations.Animation,
            _frame: Phaser.Animations.AnimationFrame
        ) => {
            this.idle()
            if(this.attackTarget != target || !this.isUsingAbility) return

            setTimeout(()=>{this.useAbility(target)}, ARCHER_PROPERTIES.ATTACK_DELAY)
        }

        this.once(Phaser.Animations.Events.ANIMATION_UPDATE, this.shootArrowCallback)
        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
    }
}
