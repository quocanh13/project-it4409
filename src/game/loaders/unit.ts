import Phaser from "phaser";
import { UNITS_SPRITESHEETS } from "../configs/spritesheets/units/units";
import { BEAR_SPRITESHEETS } from "../configs/spritesheets/units/bear";
import { LIZARD_SPRITESHEETS } from "../configs/spritesheets/units/lizard";
import { SNAKE_SPRITESHEETS } from "../configs/spritesheets/units/snake";
import { SPIDER_SPRITESHEETS } from "../configs/spritesheets/units/spider";
import { TURTLE_SPRITESHEETS } from "../configs/spritesheets/units/turtle";
import { AnimationConfig, SpritesheetConfig } from "../types/configs";
import { HumanUnitType, HUMAN_UNIT_TYPE } from "../types/units";
import { UNITS_ANIMATIONS } from "../configs/animations/units/unit";
import { BEAR_ANIMATIONS_ARRAY } from "../configs/animations/units/bear";
import { LIZARD_ANIMATIONS_ARRAY } from "../configs/animations/units/lizard";
import { SNAKE_ANIMATIONS_ARRAY } from "../configs/animations/units/snake";
import { SPIDER_ANIMATIONS_ARRAY } from "../configs/animations/units/spider";
import { TURTLE_ANIMATIONS_ARRAY } from "../configs/animations/units/turtle";

const CAVEBORN_SPRITESHEETS_ARRAY: SpritesheetConfig[] = [
    ...Object.values(BEAR_SPRITESHEETS),
    ...Object.values(LIZARD_SPRITESHEETS),
    ...Object.values(SNAKE_SPRITESHEETS),
    ...Object.values(SPIDER_SPRITESHEETS),
    ...Object.values(TURTLE_SPRITESHEETS)
]

const CAVEBORN_ANIMATIONS_ARRAY: AnimationConfig[] = [
    ...BEAR_ANIMATIONS_ARRAY,
    ...LIZARD_ANIMATIONS_ARRAY,
    ...SNAKE_ANIMATIONS_ARRAY,
    ...SPIDER_ANIMATIONS_ARRAY,
    ...TURTLE_ANIMATIONS_ARRAY
]

export class UnitLoader {
    static loadSpritesheets(
        scene: Phaser.Scene,
        units: HumanUnitType[] = HUMAN_UNIT_TYPE.slice(0)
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
        units: HumanUnitType[] = HUMAN_UNIT_TYPE.slice(0)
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
