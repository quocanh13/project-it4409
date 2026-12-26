import * as Phaser from 'phaser';
import { LANCER_SPRITESHEETS, LANCER_BASE_SPRITESHEET } from '../../../configs/spritesheets/units/soldiers/lancer';
import { LANCER_ANIMATIONS } from '../../../configs/animations/units/lancer';
import { LancerAction, LancerColor, LancerDirection } from '../../../types/units';
import { LANCER_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { Entity } from '../../Entity';
import { LANCER_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { randomInt } from '../../../utils/random';

export class Lancer extends MeleeUnit {
    protected hp = LANCER_PROPERTIES.MAX_HP
    formationTier = LANCER_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "LANCER" as const }
    private color!: LancerColor

    private attackDirection: LancerDirection = "RIGHT"

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number,
        color?: LancerColor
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
        return LANCER_SPRITESHEETS[this.color].IDLE
    }

    defend(direction: LancerDirection){
        const action = `${direction}_DEFENCE` as LancerAction
        this.play(LANCER_ANIMATIONS[this.color][action].key, true)
    }

    private getDirectionTo(target: Entity): LancerDirection {
        if(!target.active) return 'RIGHT'
        const x0 = this.x
        const y0 = this.y
        const x1 = target.x
        const y1 = target.y
        const w = target.body!.halfWidth
        const h = target.body!.halfHeight
        
        this.setFlipX(x0 > x1)
        if(x0 < x1 - w || x0 > x1 + w){
            if(y0 < y1 - h) return 'DOWNRIGHT'
            if(y0 > y1 + h) return "UPRIGHT"
        } else {
            if(y0 < y1 - h) return 'DOWN'
            if(y0 > y1 + h) return "UP"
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
    getUseAbilityRange(): number {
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

    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false, isInPlace = false){
        this.attackDirection = this.getDirectionTo(target)
        super.changeToUseAbilityState(target, isChaseTarget, isFindNewTarget, isInPlace)
    }
}
