import { AnimationConfig } from "../../types/configs"
import { FRAMERATE_RATIO } from "../game"
import { CAVE_SPRITESHEET } from "../spritesheets/buildings"
import {
    GOBLIN_HUT_SPRITESHEET,
    FISH_HUT_SPRITESHEET,
    PIRATE_TOWER_WATER_SPRITESHEET
} from "../spritesheets/buildings"

export const CAVE_ANIMATION: AnimationConfig = {
    key: CAVE_SPRITESHEET.key,
    spritesheetKey: CAVE_SPRITESHEET.key,
    frameRate: 10 * FRAMERATE_RATIO,
    repeat: -1,
    framesConfigArray: [0, 1, 2, 3, 4, 5, 6, 7]
}

export const GOBLIN_HUT_ANIMATION: AnimationConfig = {
    key: GOBLIN_HUT_SPRITESHEET.key,
    spritesheetKey: GOBLIN_HUT_SPRITESHEET.key,
    frameRate: 10 * FRAMERATE_RATIO,
    repeat: -1,
    framesConfigArray: Array.from({ length: 12 }, (_, index) => index)
}

export const FISH_HUT_ANIMATION: AnimationConfig = {
    key: FISH_HUT_SPRITESHEET.key,
    spritesheetKey: FISH_HUT_SPRITESHEET.key,
    frameRate: 10 * FRAMERATE_RATIO,
    repeat: -1,
    framesConfigArray: Array.from({ length: 8 }, (_, index) => index)
}

export const PIRATE_TOWER_WATER_ANIMATION: AnimationConfig = {
    key: PIRATE_TOWER_WATER_SPRITESHEET.key,
    spritesheetKey: PIRATE_TOWER_WATER_SPRITESHEET.key,
    frameRate: 10 * FRAMERATE_RATIO,
    repeat: -1,
    framesConfigArray: Array.from({ length: 8 }, (_, index) => index)
}
