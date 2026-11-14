import Phaser from "phaser";
import { UNITS_SPRITESHEETS } from "../configs/spritesheets/units/units";
import { CAVEBORN_SPRITESHEETS_ARRAY } from "../configs/spritesheets/units/caveborn";
import { UnitType, UNIT_TYPE } from "../types/units";
import { UNITS_ANIMATIONS } from "../configs/animations/units/unit";
import { CAVEBORN_ANIMATIONS_ARRAY } from "../configs/animations/units/caveborn";

export class UnitLoader {
    static loadSpritesheets(
        scene: Phaser.Scene,
        units: UnitType[] = UNIT_TYPE.slice(0)
    ): void {
        for(const unit of units){
            for (const [_color, actions] of Object.entries(UNITS_SPRITESHEETS[unit])) {
                for (const [_action, spritesheet] of Object.entries(actions)) {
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

        for (const spritesheet of CAVEBORN_SPRITESHEETS_ARRAY) {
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
        scene: Phaser.Scene,
        units: UnitType[] = UNIT_TYPE.slice(0)
    ): void {
        for(const unit of units){
            for (const [_color, actions] of Object.entries(UNITS_ANIMATIONS[unit])) {
                for (const [_action, animation] of Object.entries(actions)) {
                    scene.anims.create({
                        key: animation.key,
                        frameRate: animation.frameRate,
                        repeat: animation.repeat,
                        frames: scene.anims.generateFrameNumbers(animation.spritesheetKey, animation.framesConfigInterval),    
                    })
                }
            }
        }

        for (const animation of CAVEBORN_ANIMATIONS_ARRAY) {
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
