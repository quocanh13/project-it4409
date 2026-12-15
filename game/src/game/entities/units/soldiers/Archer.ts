import * as Phaser from 'phaser';
import { ARCHER_SPRITESHEETS, ARCHER_BASE_SPRITESHEET} from '../../../configs/spritesheets/units/soldiers/archer';
import { ARCHER_ANIMATIONS } from '../../../configs/animations/units/archer';
import { ArcherColor } from '../../../types/units';
import { ArcherArrow } from '../../projectiles/ArcherArrow';
import { calculateAlphaByTime } from '../../../utils/physic';
import { ARCHER_PROPERTIES } from '../../../configs/properties/units';
import { Entity } from '../../Entity';
import { ARCHER_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { RangedUnit } from '../RangedUnit';
import { GRAVITY } from '../../../configs/game';
import { randomInt } from '../../../utils/random';

export class Archer extends RangedUnit {
    protected hp = ARCHER_PROPERTIES.MAX_HP
    formationTier = ARCHER_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "ARCHER" as const }
    damage = ARCHER_PROPERTIES.DAMAGE
    private color!: ArcherColor

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number,
        color?: ArcherColor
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
    getLaunchFrame(): number {
        return ARCHER_PROPERTIES.PROJECTILE_FRAME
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

    launchProjectile(target: Entity){
        const targetX = target.x
        const targetY = target.y
        const a = calculateAlphaByTime(
            this.x, this.y, targetX, targetY, 
            GRAVITY, ARCHER_PROPERTIES.PROJECTILE_FLYING_DURATION
        )
        if(a == null) throw new Error("calculateAlphaByTime return null")
        const arrow = new ArcherArrow(this.scene, this, this.factionId);
        arrow.changeToFlyingState(targetX, targetY, a.v, a.alpha, target)
    }
}
