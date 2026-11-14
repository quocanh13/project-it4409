import Phaser from "phaser";
import { BUILDINGS_SPRITESHEETS, CAVE_SPRITESHEET } from "../configs/spritesheets/buildings";
import { CAVE_ANIMATION } from "../configs/animations/buildings";

export class BuildingLoader {
    static loadSpritesheets(
        scene: Phaser.Scene
    ): void {
        for (const [_color, buildings] of Object.entries(BUILDINGS_SPRITESHEETS)) {
            for (const [_type, spritesheet] of Object.entries(buildings)) {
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

        scene.load.spritesheet(
            CAVE_SPRITESHEET.key,
            CAVE_SPRITESHEET.path,
            {
                frameWidth: CAVE_SPRITESHEET.spriteSize.frameWidth,
                frameHeight: CAVE_SPRITESHEET.spriteSize.frameHeight
            }
        );
    }

    static createAnimations(
        scene: Phaser.Scene
    ): void {
        scene.anims.create({
            key: CAVE_ANIMATION.key,
            frameRate: CAVE_ANIMATION.frameRate,
            repeat: CAVE_ANIMATION.repeat,
            frames: scene.anims.generateFrameNumbers(
                CAVE_ANIMATION.spritesheetKey,
                { frames: CAVE_ANIMATION.framesConfigArray }
            )
        });
    }
}
