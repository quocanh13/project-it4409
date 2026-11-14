import Phaser from "phaser";
import { ENEMIES_SPRITESHEETS } from "../configs/spritesheets/enemies/enemies";
import { ENEMIES_ANIMATIONS } from "../configs/animations/enemies/enemies";

export class EnemyLoader {
    static loadSpritesheets(
        scene: Phaser.Scene
    ): void {
        for (const spritesheet of ENEMIES_SPRITESHEETS) {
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
        for (const animation of ENEMIES_ANIMATIONS) {
            scene.anims.create({
                key: animation.key,
                frameRate: animation.frameRate,
                repeat: animation.repeat,
                frames: scene.anims.generateFrameNumbers(
                    animation.spritesheetKey,
                    { frames: animation.framesConfigArray }
                )
            });
        }
    }
}
