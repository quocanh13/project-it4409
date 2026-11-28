import * as Phaser from 'phaser';
import { WARRIOR_SPRITESHEETS, WARRIOR_BASE_SPRITESHEET } from '../../../configs/spritesheets/units/soldiers/warrior';
import { WarriorColor } from '../../../types/units';
import { WARRIOR_ANIMATION } from '../../../configs/animations/units/warrior';
import { WARRIOR_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { WARRIOR_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { randomInt } from '../../../utils/random';

export class Warrior extends MeleeUnit {
    protected hp = WARRIOR_PROPERTIES.MAX_HP;
    formationTier = WARRIOR_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "WARRIOR" as const }
    private color!: WarriorColor

    constructor(
        scene: Phaser.Scene, 
        x: number, 
        y: number,
        altitudeLevel: number,
        factionId: number,
        color?: WarriorColor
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
        return WARRIOR_SPRITESHEETS[this.color].IDLE
    }
    getDamage(): number {
        return WARRIOR_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return WARRIOR_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return WARRIOR_BASE_SPRITESHEET.size.height * WARRIOR_BASE_SPRITESHEET.scale
    }
    getWidth(): number {
        return WARRIOR_BASE_SPRITESHEET.size.width * WARRIOR_BASE_SPRITESHEET.scale
    }
    getUseAbilityRange(): number {
        return WARRIOR_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return WARRIOR_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return WARRIOR_PROPERTIES.ATTACK_DELAY
    }
    getHpBarScale() {
        return WARRIOR_HP_BAR
    }
    getHpBarTopDistanceRatio(): number {
        return WARRIOR_HP_BAR.topDistanceRatio
    }

    playIdle(){
        this.play(WARRIOR_ANIMATION[this.color]["IDLE"].key, true)
    }
    playMove(){
        this.play(WARRIOR_ANIMATION[this.color]["RUN"].key, true)
    }
    playUseAbility(){
        this.play(WARRIOR_ANIMATION[this.color]["ATTACK1"].key, true)
    }
}
