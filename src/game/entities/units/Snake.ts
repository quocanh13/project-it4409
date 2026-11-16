import * as Phaser from 'phaser';
import { SNAKE_SPRITESHEETS } from '../../configs/spritesheets/units/snake';
import { SNAKE_ANIMATIONS } from '../../configs/animations/units/snake';
import { SNAKE_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { GameScene } from '../../scenes/GameScene';
import { SNAKE_HP_BAR } from '../../ui/hp_bar/config/units';

export class Snake extends Unit {
    protected hp = SNAKE_PROPERTIES.MAX_HP

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number
    ) {
        const spritesheet = SNAKE_SPRITESHEETS.IDLE
        super(scene, x, y, spritesheet.key);

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(SNAKE_ANIMATIONS.IDLE)
    }

    getDamage(): number {
        return SNAKE_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return SNAKE_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return SNAKE_SPRITESHEETS.IDLE.size.height * SNAKE_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return SNAKE_SPRITESHEETS.IDLE.size.width * SNAKE_SPRITESHEETS.IDLE.scale
    }
    getAttackRange(): number {
        return SNAKE_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return SNAKE_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return SNAKE_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(SNAKE_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(SNAKE_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(SNAKE_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return SNAKE_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return SNAKE_HP_BAR.topDistanceRatio
    }
}
