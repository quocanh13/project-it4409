import Phaser from "phaser";
import { PROJECTILES_SPRITESHEETS } from "../configs/spritesheets/projectiles/projectiles";
import { PROJECTILES_ANIMATIONS } from "../configs/animations/projectiles/projectiles";

export class ProjectileLoader {
    static loadSpritesheets(
        scene: Phaser.Scene
    ): void {
        for (const [_name, spritesheet] of Object.entries(PROJECTILES_SPRITESHEETS)) {
            scene.load.spritesheet(
                spritesheet.key,
                spritesheet.path,
                {
                    frameWidth: spritesheet.spriteSize.frameWidth,
                    frameHeight: spritesheet.spriteSize.frameHeight
                }
            );
        }
    }

    static createAnimations(
        scene: Phaser.Scene
    ): void {
        for (const animation of PROJECTILES_ANIMATIONS) {
            scene.anims.create({
                key: animation.key,
                frameRate: animation.frameRate,
                repeat: animation.repeat,
                frames: scene.anims.generateFrameNumbers(
                    animation.spritesheetKey,
                    { frames: animation.framesConfigArray }
                )
            })
        }
    }
}
