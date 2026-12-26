import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { TREE_SPRITESHEETS } from "../../spritesheets/resources/tree"

const BASE_ANIMATION_CONFIG = {
    frameRate: 10 * FRAMERATE_RATIO,
    repeat: -1
}

const TREE_IDLE_FRAMES = [0, 1, 2, 3, 4, 5, 6, 7]

export const TREE_ANIMATIONS: AnimationConfig[] = TREE_SPRITESHEETS.map(spritesheet => ({
    ...BASE_ANIMATION_CONFIG,
    key: `${spritesheet.key}-idle`,
    spritesheetKey: spritesheet.key,
    framesConfigArray: TREE_IDLE_FRAMES
}))
