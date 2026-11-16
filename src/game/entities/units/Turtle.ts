import * as Phaser from 'phaser';
import { TURTLE_SPRITESHEETS } from '../../configs/spritesheets/units/turtle';
import { TURTLE_ANIMATIONS } from '../../configs/animations/units/turtle';
import { TURTLE_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { GameScene } from '../../scenes/GameScene';
import { TURTLE_HP_BAR } from '../../ui/hp_bar/config/units';

export class Turtle extends Unit {
    protected hp = TURTLE_PROPERTIES.MAX_HP

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number
    ) {
        const spritesheet = TURTLE_SPRITESHEETS.IDLE
        super(scene, x, y, spritesheet.key);

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(TURTLE_ANIMATIONS.IDLE)
    }

    guardIn(){
        this.play(TURTLE_ANIMATIONS.GUARD_IN.key, true)
    }

    guardOut(){
        this.play(TURTLE_ANIMATIONS.GUARD_OUT.key, true)
    }

    getDamage(): number {
        return TURTLE_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return TURTLE_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return TURTLE_SPRITESHEETS.IDLE.size.height * TURTLE_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return TURTLE_SPRITESHEETS.IDLE.size.width * TURTLE_SPRITESHEETS.IDLE.scale
    }
    getAttackRange(): number {
        return TURTLE_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return TURTLE_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return TURTLE_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(TURTLE_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(TURTLE_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(TURTLE_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return TURTLE_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return TURTLE_HP_BAR.topDistanceRatio
    }
}
