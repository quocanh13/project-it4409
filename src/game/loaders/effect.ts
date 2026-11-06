import Phaser from "phaser";
import { EFFECT_SPRITESHEETS } from "../configs/spritesheets/effects/effects";
import { EFFECT_ANIMATION } from "../configs/animations/effects/effects";

export class EffectLoader {
    static loadSpritesheets(
        scene: Phaser.Scene
    ): void {
        for (const [_name, spritesheet] of Object.entries(EFFECT_SPRITESHEETS)) {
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
        for (const [_name, animation] of Object.entries(EFFECT_ANIMATION)) {
            scene.anims.create({
                key: animation.key,
                frameRate: animation.frameRate,
                repeat: animation.repeat,
                frames: scene.anims.generateFrameNumbers(
                    animation.spritesheetKey,
                    animation.framesConfigInterval
                )
            })
        }
    }
}
