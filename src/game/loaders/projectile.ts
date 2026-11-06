import Phaser from "phaser";
import { PROJECTILES_SPRITESHEETS } from "../configs/spritesheets/projectiles/projectiles";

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
}
