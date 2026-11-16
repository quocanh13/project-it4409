import * as Phaser from 'phaser';
import { LIZARD_SPRITESHEETS } from '../../configs/spritesheets/units/lizard';
import { LIZARD_ANIMATIONS } from '../../configs/animations/units/lizard';
import { LIZARD_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { GameScene } from '../../scenes/GameScene';
import { LIZARD_HP_BAR } from '../../ui/hp_bar/config/units';

export class Lizard extends Unit {
    protected hp = LIZARD_PROPERTIES.MAX_HP

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number
    ) {
        const spritesheet = LIZARD_SPRITESHEETS.IDLE
        super(scene, x, y, spritesheet.key);

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(LIZARD_ANIMATIONS.IDLE)
    }

    hit(){
        this.play(LIZARD_ANIMATIONS.HIT.key, true)
    }

    getDamage(): number {
        return LIZARD_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return LIZARD_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return LIZARD_SPRITESHEETS.IDLE.size.height * LIZARD_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return LIZARD_SPRITESHEETS.IDLE.size.width * LIZARD_SPRITESHEETS.IDLE.scale
    }
    getAttackRange(): number {
        return LIZARD_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return LIZARD_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return LIZARD_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(LIZARD_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(LIZARD_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(LIZARD_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return LIZARD_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return LIZARD_HP_BAR.topDistanceRatio
    }
}
