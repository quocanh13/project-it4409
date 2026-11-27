import * as Phaser from 'phaser';
import { ARCHER_ARROW_SPRITESHEET } from "../../configs/spritesheets/projectiles/archer_arrow";
import { Projectile } from './Projectile';
import { Archer } from '../units/soldiers/Archer';
import { SpritesheetConfig } from '../../types/configs';
import { Entity } from '../Entity';

export class ArcherArrow extends Projectile{
    constructor(
        scene: Phaser.Scene,
        shooter: Archer,
        factionId: number
    ) {
        const spritesheet = ARCHER_ARROW_SPRITESHEET
        super(scene, shooter, shooter.x, shooter.y, factionId, spritesheet.key);

        this.init()
        this.shooter = shooter
    }
    
    getDefaultSpritesheet(): SpritesheetConfig {
        return ARCHER_ARROW_SPRITESHEET
    }

    playIdle(): void {
    }
    playFlying(): void {
    }
}