import * as Phaser from 'phaser';
import { BOMB_IDLE_SPRITESHEET, BOMB_SPINNING_SPRITESHEET } from "../../configs/spritesheets/projectiles/bomb";
import { BOMB_FUSELIT_ANIMATION, BOMB_SPINNING_ANIMATION } from "../../configs/animations/projectiles/bomb";
import { Projectile } from './Projectile';
import { Unit } from '../units/Unit';
import { SpritesheetConfig } from '../../types/configs';
import { Entity } from '../Entity';

export class Bomb extends Projectile{
    static ACCELERATION_Y = 400
    private targetX!: number
    private targetY!: number
    private destroyed = false

    constructor(
        scene: Phaser.Scene,
        shooter: Unit,
        factionId: number,
    ) {
        const spritesheet = BOMB_SPINNING_SPRITESHEET
        super(scene, shooter, shooter.x, shooter.y, factionId, spritesheet.key);
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return BOMB_SPINNING_SPRITESHEET
    }

    playIdle(): void {
        this.stop()
        this.setTexture(BOMB_IDLE_SPRITESHEET.key)
    }
    playFlying(): void {
        this.play(BOMB_SPINNING_ANIMATION.key)
    }
}
