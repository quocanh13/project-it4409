import * as Phaser from 'phaser';
import { HARPOON_SPRITESHEET } from "../../configs/spritesheets/projectiles/harpoon";
import { Projectile } from './Projectile';
import { Unit } from '../units/Unit';
import { SpritesheetConfig } from '../../types/configs';

export class Harpoon extends Projectile{
    static ACCELERATION_Y = 400

    constructor(
        scene: Phaser.Scene,
        shooter: Unit,
        factionId: number
    ) {
        const spritesheet = HARPOON_SPRITESHEET
        super(scene, shooter, shooter.x, shooter.y, factionId, spritesheet.key);
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return HARPOON_SPRITESHEET
    }

    playIdle(): void {
        this.stop()
        this.setTexture(HARPOON_SPRITESHEET.key)
    }

    playFlying(): void {
        this.stop()
        this.setTexture(HARPOON_SPRITESHEET.key)
    }

    update(): void {
        super.update()

        const velocity = this.body?.velocity
        if(!velocity || (velocity.x === 0 && velocity.y === 0)) return

        const angle = Math.atan2(velocity.y, velocity.x)
        this.setRotation(angle + Math.PI/4)
    }
}
