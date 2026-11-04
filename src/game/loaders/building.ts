import Phaser from "phaser";
import { BUILDINGS_SPRITESHEETS } from "../configs/spritesheets/buildings";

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
    }
}
