import Phaser from "phaser";
import { UNITS_SPRITESHEETS } from "../configs/spritesheets/units/units";
import { BEAR_SPRITESHEETS } from "../configs/spritesheets/units/animals/bear";
import { LIZARD_SPRITESHEETS } from "../configs/spritesheets/units/animals/lizard";
import { SNAKE_SPRITESHEETS } from "../configs/spritesheets/units/animals/snake";
import { SPIDER_SPRITESHEETS } from "../configs/spritesheets/units/animals/spider";
import { TURTLE_SPRITESHEETS } from "../configs/spritesheets/units/animals/turtle";
import { GNOLL_SPRITESHEETS } from "../configs/spritesheets/units/elves/gnoll";
import { GNOME_SPRITESHEETS } from "../configs/spritesheets/units/elves/gnome";
import { MINOTAUR_SPRITESHEETS } from "../configs/spritesheets/units/elves/minotaur";
import { PANDA_SPRITESHEETS } from "../configs/spritesheets/units/animals/panda";
import { SKULL_SPRITESHEETS } from "../configs/spritesheets/units/elves/skull";
import { THIEF_SPRITESHEETS } from "../configs/spritesheets/units/elves/thief";
import { HARPOON_SHARK_SPRITESHEETS } from "../configs/spritesheets/units/fishes/harpoon_shark";
import { BOMB_FISH_SPRITESHEETS } from "../configs/spritesheets/units/fishes/bomb_fish";
import { AnimationConfig, SpritesheetConfig } from "../types/configs";
import { HumanUnitType, HUMAN_UNIT_TYPE } from "../types/units";
import { UNITS_ANIMATIONS } from "../configs/animations/units/unit";
import { BEAR_ANIMATIONS_ARRAY } from "../configs/animations/units/bear";
import { LIZARD_ANIMATIONS_ARRAY } from "../configs/animations/units/lizard";
import { SNAKE_ANIMATIONS_ARRAY } from "../configs/animations/units/snake";
import { SPIDER_ANIMATIONS_ARRAY } from "../configs/animations/units/spider";
import { TURTLE_ANIMATIONS_ARRAY } from "../configs/animations/units/turtle";
import { GNOLL_ANIMATIONS_ARRAY } from "../configs/animations/units/gnoll";
import { GNOME_ANIMATIONS_ARRAY } from "../configs/animations/units/gnome";
import { MINOTAUR_ANIMATIONS_ARRAY } from "../configs/animations/units/minotaur";
import { PANDA_ANIMATIONS_ARRAY } from "../configs/animations/units/panda";
import { SKULL_ANIMATIONS_ARRAY } from "../configs/animations/units/skull";
import { THIEF_ANIMATIONS_ARRAY } from "../configs/animations/units/thief";
import { HARPOON_SHARK_ANIMATIONS_ARRAY } from "../configs/animations/units/harpoon_shark";
import { BOMB_FISH_ANIMATIONS_ARRAY } from "../configs/animations/units/bomb_fish";
import { SPEAR_GOBLIN_SPRITESHEETS } from "../configs/spritesheets/units/elves/spear_goblin";
import { PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS } from "../configs/spritesheets/units/elves/spear_goblin";
import { TORCH_GOBLIN_SPRITESHEETS } from "../configs/spritesheets/units/elves/torch_goblin";
import { PROJECTILE_HEX_SHAMAN_SPRITESHEETS } from "../configs/spritesheets/units/elves/projectile_hex_shaman";
import { SPELL_HEX_SHAMAN_SPRITESHEETS } from "../configs/spritesheets/units/elves/spell_hex_shaman";
import { TROLL_SPRITESHEETS } from "../configs/spritesheets/units/enemies/troll";
import { SPEAR_GOBLIN_ANIMATIONS_ARRAY } from "../configs/animations/units/elves/spear_goblin";
import { TORCH_GOBLIN_ANIMATIONS_ARRAY } from "../configs/animations/units/elves/torch_goblin";
import { PROJECTILE_HEX_SHAMAN_ANIMATIONS_ARRAY } from "../configs/animations/units/elves/projectile_hex_shaman";
import { SPELL_HEX_SHAMAN_ANIMATIONS_ARRAY } from "../configs/animations/units/elves/spell_hex_shaman";
import { TROLL_ANIMATIONS_ARRAY } from "../configs/animations/units/enemies/troll";
import { PADDLE_SHARK_SPRITESHEETS } from "../configs/spritesheets/units/fishes/paddle_shark";
import { PADDLE_SHARK_ANIMATIONS_ARRAY } from "../configs/animations/units/paddle_shark";
import { BAT_SPRITESHEETS } from "../configs/spritesheets/units/enemies/bat";
import { BEE_SPRITESHEETS } from "../configs/spritesheets/units/enemies/bee";
import { IMP_SPRITESHEETS } from "../configs/spritesheets/units/enemies/imp";
import { BAT_ANIMATIONS_ARRAY } from "../configs/animations/units/bat";
import { BEE_ANIMATIONS_ARRAY } from "../configs/animations/units/bee";
import { IMP_ANIMATIONS_ARRAY } from "../configs/animations/units/imp";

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

const ENEMY_SPRITESHEETS_ARRAY: SpritesheetConfig[] = [
    ...Object.values(GNOLL_SPRITESHEETS),
    ...Object.values(GNOME_SPRITESHEETS),
    ...Object.values(MINOTAUR_SPRITESHEETS),
    ...Object.values(PANDA_SPRITESHEETS),
    ...Object.values(SKULL_SPRITESHEETS),
    ...Object.values(THIEF_SPRITESHEETS),
    ...Object.values(HARPOON_SHARK_SPRITESHEETS),
    ...Object.values(BOMB_FISH_SPRITESHEETS),
    ...Object.values(PADDLE_SHARK_SPRITESHEETS),
    ...Object.values(SPEAR_GOBLIN_SPRITESHEETS),
    ...Object.values(PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS),
    ...Object.values(TORCH_GOBLIN_SPRITESHEETS),
    ...Object.values(PROJECTILE_HEX_SHAMAN_SPRITESHEETS),
    ...Object.values(SPELL_HEX_SHAMAN_SPRITESHEETS),
    ...Object.values(TROLL_SPRITESHEETS),
    ...Object.values(BAT_SPRITESHEETS),
    ...Object.values(BEE_SPRITESHEETS),
    ...Object.values(IMP_SPRITESHEETS)
]

const ENEMY_ANIMATIONS_ARRAY: AnimationConfig[] = [
    ...GNOLL_ANIMATIONS_ARRAY,
    ...GNOME_ANIMATIONS_ARRAY,
    ...MINOTAUR_ANIMATIONS_ARRAY,
    ...PANDA_ANIMATIONS_ARRAY,
    ...SKULL_ANIMATIONS_ARRAY,
    ...THIEF_ANIMATIONS_ARRAY,
    ...HARPOON_SHARK_ANIMATIONS_ARRAY,
    ...BOMB_FISH_ANIMATIONS_ARRAY,
    ...PADDLE_SHARK_ANIMATIONS_ARRAY,
    ...SPEAR_GOBLIN_ANIMATIONS_ARRAY,
    ...TORCH_GOBLIN_ANIMATIONS_ARRAY,
    ...PROJECTILE_HEX_SHAMAN_ANIMATIONS_ARRAY,
    ...SPELL_HEX_SHAMAN_ANIMATIONS_ARRAY,
    ...TROLL_ANIMATIONS_ARRAY,
    ...BAT_ANIMATIONS_ARRAY,
    ...BEE_ANIMATIONS_ARRAY,
    ...IMP_ANIMATIONS_ARRAY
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

        for (const spritesheet of ENEMY_SPRITESHEETS_ARRAY) {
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

        for (const animation of ENEMY_ANIMATIONS_ARRAY) {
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
