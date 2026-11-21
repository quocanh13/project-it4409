import * as Phaser from 'phaser';
import { ARCHER_SPRITESHEETS, ARCHER_BASE_SPRITESHEET} from '../../configs/spritesheets/units/archer';
import { ARCHER_ANIMATIONS } from '../../configs/animations/units/archer';
import { ArcherColor } from '../../types/units';
import { ArcherArrow } from '../projectiles/ArcherArrow';
import { calculateAlphaByTime } from '../../utils/physic';
import { ARCHER_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { Entity } from '../Entity';
import { ARCHER_HP_BAR } from '../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../types/configs';
import { ArcherUseAbilityState } from './states/ArcherState';
import { MoveState } from './states/UnitState';

export class Archer extends Unit {
    protected hp = ARCHER_PROPERTIES.MAX_HP
    damage = ARCHER_PROPERTIES.DAMAGE
    private color!: ArcherColor

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        factionId: number,
        color: ArcherColor
    ) {
        super(scene, x, y, factionId);
        this.color = color
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return ARCHER_SPRITESHEETS[this.color].IDLE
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
    getUseAbilityRange(): number {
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
        this.play(ARCHER_ANIMATIONS[this.color].SHOOT.key, true)
    }
    protected getHpBarScale() {
        return ARCHER_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return ARCHER_HP_BAR.topDistanceRatio
    }

    shootArrow(target: Entity){
        const targetX = target.x
        const targetY = target.y
        const a = calculateAlphaByTime(
            this.x, this.y, targetX, targetY, 
            ArcherArrow.ACCELERATION_Y, ARCHER_PROPERTIES.ARROW_FLYING_DURATION
        )
        if(a == null) throw new Error("calculateAlphaByTime return null")
        new ArcherArrow(this.scene, this, targetX, targetY, a.v, a.alpha, this.factionId, target);
    }
    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false): void {
        const useAbilityState = new ArcherUseAbilityState(this, target, isChaseTarget, isFindNewTarget)
        this.changeState(useAbilityState)
    }
}
