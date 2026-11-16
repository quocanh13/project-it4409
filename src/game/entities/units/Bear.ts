import * as Phaser from 'phaser';
import { BEAR_SPRITESHEETS } from '../../configs/spritesheets/units/bear';
import { BEAR_ANIMATIONS } from '../../configs/animations/units/bear';
import { BEAR_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { GameScene } from '../../scenes/GameScene';
import { BEAR_HP_BAR } from '../../ui/hp_bar/config/units';

export class Bear extends Unit {
    protected hp = BEAR_PROPERTIES.MAX_HP

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number
    ) {
        const spritesheet = BEAR_SPRITESHEETS.IDLE
        super(scene, x, y, spritesheet.key);

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(BEAR_ANIMATIONS.IDLE)
    }

    getDamage(): number {
        return BEAR_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return BEAR_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return BEAR_SPRITESHEETS.IDLE.size.height * BEAR_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return BEAR_SPRITESHEETS.IDLE.size.width * BEAR_SPRITESHEETS.IDLE.scale
    }
    getAttackRange(): number {
        return BEAR_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return BEAR_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return BEAR_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(BEAR_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(BEAR_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(BEAR_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return BEAR_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return BEAR_HP_BAR.topDistanceRatio
    }
}
