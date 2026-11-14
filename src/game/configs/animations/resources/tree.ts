import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../../constants/game"
import { TREE_SPRITESHEET } from "../../spritesheets/resources/tree"
import { TREE_TYPES, TreeType } from "../../../types/resources"

const BASE_ANIMATION_CONFIG = {
    frameRate: 5 * FRAMERATE_RATIO,
    repeat: -1,
    spritesheetKey: TREE_SPRITESHEET.key
}

export const TREE_ANIMATIONS: Record<TreeType, AnimationConfig> = {
    IDLE: {
        ...BASE_ANIMATION_CONFIG,
        key: "tree-idle",
        framesConfigArray: [0, 1, 2, 3]
    },
    VIBRIANT: {
        ...BASE_ANIMATION_CONFIG,
        key: "tree-vibriant",
        framesConfigArray: [4, 5]
    },
    STUMP: {
        ...BASE_ANIMATION_CONFIG,
        key: "tree-stump",
        framesConfigArray: [8]
    },
}