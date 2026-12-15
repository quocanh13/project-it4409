import Phaser from "phaser";
import { RESOURCES_SPRITESHEETS } from "../configs/spritesheets/resources/resources";
import { RESOURCES_ANIMATIONS } from "../configs/animations/resources/resources";

export class ResourceLoader {
    static loadSpritesheets(
        scene: Phaser.Scene
    ): void {
        for (const [_name, spritesheet] of Object.entries(RESOURCES_SPRITESHEETS)) {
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
        for (const [_name, animation] of Object.entries(RESOURCES_ANIMATIONS)) {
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
