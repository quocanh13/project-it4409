import Phaser from "phaser";
import { UI_SPRITESHEETS } from "../configs/spritesheets/ui/ui";

export class UILoader {
    static loadSpritesheets(
        scene: Phaser.Scene
    ): void {
        for (const [_name, spritesheet] of Object.entries(UI_SPRITESHEETS)) {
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
