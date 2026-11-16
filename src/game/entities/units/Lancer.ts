import * as Phaser from 'phaser';
import { LANCER_SPRITESHEETS, LANCER_BASE_SPRITESHEET } from '../../configs/spritesheets/units/lancer';
import { LANCER_ANIMATIONS } from '../../configs/animations/units/lancer';
import { LancerAction, LancerColor, LancerDirection } from '../../types/units';
import { LANCER_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { Entity } from '../Entity';
import { GameScene } from '../../scenes/GameScene';
import { LANCER_HP_BAR } from '../../ui/hp_bar/config/units';

export class Lancer extends Unit {
    protected hp = LANCER_PROPERTIES.MAX_HP
    private color!: LancerColor

    private attackDirection: LancerDirection = "RIGHT"

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        color: LancerColor
    ) {
        const spritesheet = LANCER_SPRITESHEETS[color].IDLE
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
        this.play(LANCER_ANIMATIONS[color].IDLE)
    }

    defend(direction: LancerDirection){
        const action = `${direction}_DEFENCE` as LancerAction
        this.play(LANCER_ANIMATIONS[this.color][action].key, true)
    }

    private getDirectionTo(target: Entity): LancerDirection {
        const w0 = this.body!.width/2
        const h0 = this.body!.height/2
        const x0 = this.body!.x + w0
        const y0 = this.body!.y + h0

        const w1 = target.body!.width/2
        const h1 = target.body!.height/2
        const x1 = target.body!.x + w1
        const y1 = target.body!.y + h1
        
        this.setFlipX(x0 > x1)
        if(x0 >= x1 - w1*0.7 && x0 <= x1 + w1*0.7){
            if(y0 <= y1 - h1) return "DOWN"
            else if(y0 >= y1 + h1) return "UP"
        } else {
            if(y0 <= y1 - h1*0.7) return "DOWNRIGHT"
            else if(y0 >= y1 + h1*0.7) return "UPRIGHT"
        }
        return "RIGHT"
    }

    getDamage(): number {
        return LANCER_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return LANCER_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return LANCER_BASE_SPRITESHEET.size.height * LANCER_BASE_SPRITESHEET.scale
    }
    getWidth(): number {
        return LANCER_BASE_SPRITESHEET.size.width * LANCER_BASE_SPRITESHEET.scale
    }
    getAttackRange(): number {
        return LANCER_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return LANCER_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return LANCER_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(LANCER_ANIMATIONS[this.color]["IDLE"].key, true)
    }
    playMove(){
        this.play(LANCER_ANIMATIONS[this.color]["RUN"].key, true)
    }
    playUseAbility(){
        const action = `${this.attackDirection}_ATTACK` as LancerAction
        this.play(LANCER_ANIMATIONS[this.color][action].key, true)
    }
    protected getHpBarScale() {
        return LANCER_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return LANCER_HP_BAR.topDistanceRatio
    }

    useAbility(target: Entity){
        if(!this.canUseAbility(target)){
            this.idle()
            this.cancelUseAbility()
            return
        }

        this.clearUseAbilityCallback()

        this.attackDirection = this.getDirectionTo(target)

        this.playUseAbility()

        this.useAbilityCompleCallback = () => {
            this.defend(this.attackDirection)

            if(!this.canUseAbility(target)) return

            target.takeDamage(this)

            const callback = this.useAbilityCompleCallback
            setTimeout(()=>{
                if(this.useAbilityCompleCallback !== callback) return
                this.useAbility(target)
            }, LANCER_PROPERTIES.ATTACK_DELAY)
        }

        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
    }
}
