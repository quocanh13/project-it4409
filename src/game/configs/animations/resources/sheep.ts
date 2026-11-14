import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../../constants/game"
import { SheepType } from "../../../types/resources"
import {
    SHEEP_IDLE_SPRITESHEET,
    SHEEP_MOVE_SPRITESHEET,
    SHEEP_GRASS_SPRITESHEET
} from "../../spritesheets/resources/sheep"

const BASE_ANIMATION_CONFIG = {
    frameRate: 10 * FRAMERATE_RATIO,
    repeat: -1
}

export const SHEEP_ANIMATIONS: Record<SheepType, AnimationConfig> = {
    IDLE: {
        ...BASE_ANIMATION_CONFIG,
        key: "sheep-idle",
        spritesheetKey: SHEEP_IDLE_SPRITESHEET.key,
        framesConfigArray: [0, 1, 2, 3, 4, 5]
    },
    MOVE: {
        ...BASE_ANIMATION_CONFIG,
        key: "sheep-move",
        spritesheetKey: SHEEP_MOVE_SPRITESHEET.key,
        framesConfigArray: [0, 1, 2, 3]
    },
    GRASS: {
        ...BASE_ANIMATION_CONFIG,
        key: "sheep-grass",
        spritesheetKey: SHEEP_GRASS_SPRITESHEET.key,
        framesConfigArray: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    }
}
