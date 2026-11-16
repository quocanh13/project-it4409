import * as Phaser from 'phaser';
import { WARRIOR_SPRITESHEETS, WARRIOR_BASE_SPRITESHEET } from '../../configs/spritesheets/units/warrior';
import { WarriorColor } from '../../types/units';
import { WARRIOR_ANIMATION } from '../../configs/animations/units/warrior';
import { WARRIOR_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { GameScene } from '../../scenes/GameScene';
import { WARRIOR_HP_BAR } from '../../ui/hp_bar/config/units';

export class Warrior extends Unit {
    protected hp = WARRIOR_PROPERTIES.MAX_HP;
    private color!: WarriorColor
    
    isMoving: boolean = false

    constructor(
        scene: Phaser.Scene, 
        x: number, 
        y: number,
        color: WarriorColor
    ) {
        const spritesheet = WARRIOR_SPRITESHEETS[color].IDLE
        super(scene, x, y, spritesheet.key);
        this.color = color

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(WARRIOR_ANIMATION[color].IDLE)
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
    getAttackRange(): number {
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
