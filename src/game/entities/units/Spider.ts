import * as Phaser from 'phaser';
import { SPIDER_SPRITESHEETS } from '../../configs/spritesheets/units/spider';
import { SPIDER_ANIMATIONS } from '../../configs/animations/units/spider';
import { SPIDER_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { GameScene } from '../../scenes/GameScene';
import { SPIDER_HP_BAR } from '../../ui/hp_bar/config/units';

export class Spider extends Unit {
    protected hp = SPIDER_PROPERTIES.MAX_HP

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number
    ) {
        const spritesheet = SPIDER_SPRITESHEETS.IDLE
        super(scene, x, y, spritesheet.key);

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(SPIDER_ANIMATIONS.IDLE)
    }

    getDamage(): number {
        return SPIDER_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return SPIDER_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return SPIDER_SPRITESHEETS.IDLE.size.height * SPIDER_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return SPIDER_SPRITESHEETS.IDLE.size.width * SPIDER_SPRITESHEETS.IDLE.scale
    }
    getAttackRange(): number {
        return SPIDER_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return SPIDER_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return SPIDER_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(SPIDER_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(SPIDER_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(SPIDER_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return SPIDER_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return SPIDER_HP_BAR.topDistanceRatio
    }
}
