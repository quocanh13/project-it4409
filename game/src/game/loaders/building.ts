import Phaser from "phaser";
import {
    BUILDINGS_SPRITESHEETS,
    CAVE_SPRITESHEET,
    CONSTRUCTION_SPRITES,
    GOBLIN_HUT_SPRITESHEET,
    FISH_HUT_SPRITESHEET,
    PIRATE_TOWER_GROUND_SPRITESHEET,
    PIRATE_TOWER_WATER_SPRITESHEET
} from "../configs/spritesheets/buildings";
import {
    CAVE_ANIMATION,
    GOBLIN_HUT_ANIMATION,
    FISH_HUT_ANIMATION,
    PIRATE_TOWER_WATER_ANIMATION
} from "../configs/animations/buildings";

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

        for(const { key, path } of Object.values(CONSTRUCTION_SPRITES)) scene.load.image(key, path)

        scene.load.spritesheet(
            CAVE_SPRITESHEET.key,
            CAVE_SPRITESHEET.path,
            {
                frameWidth: CAVE_SPRITESHEET.spriteSize.frameWidth,
                frameHeight: CAVE_SPRITESHEET.spriteSize.frameHeight
            }
        );

        for(const spritesheet of [
            GOBLIN_HUT_SPRITESHEET,
            FISH_HUT_SPRITESHEET,
            PIRATE_TOWER_GROUND_SPRITESHEET,
            PIRATE_TOWER_WATER_SPRITESHEET
        ]) {
            scene.load.spritesheet(
                spritesheet.key,
                spritesheet.path,
                {
                    frameWidth: spritesheet.spriteSize.frameWidth,
                    frameHeight: spritesheet.spriteSize.frameHeight
                }
            )
        }
    }

    static createAnimations(
        scene: Phaser.Scene
    ): void {
        for(const animation of [
            CAVE_ANIMATION,
            GOBLIN_HUT_ANIMATION,
            FISH_HUT_ANIMATION,
            PIRATE_TOWER_WATER_ANIMATION
        ]) {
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
