import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { PigType } from "../../../types/resources"
import {
    PIG_IDLE_SPRITESHEET,
    PIG_RUN_SPRITESHEET
} from "../../spritesheets/resources/pig"

const BASE_ANIMATION_CONFIG = {
    frameRate: 10 * FRAMERATE_RATIO,
    repeat: -1
}

export const PIG_ANIMATIONS: Record<PigType, AnimationConfig> = {
    IDLE: {
        ...BASE_ANIMATION_CONFIG,
        key: "pig-idle",
        spritesheetKey: PIG_IDLE_SPRITESHEET.key,
        framesConfigArray: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
    },
    MOVE: {
        ...BASE_ANIMATION_CONFIG,
        key: "pig-run",
        spritesheetKey: PIG_RUN_SPRITESHEET.key,
        framesConfigArray: [0, 1, 2, 3]
    }
}
