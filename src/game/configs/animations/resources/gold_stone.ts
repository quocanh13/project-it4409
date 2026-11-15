import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../../constants/game"
import { GOLD_STONE_SPRITESHEETS } from "../../spritesheets/resources/gold_stone"

const BASE_ANIMATION_CONFIG = {
    frameRate: 10 * FRAMERATE_RATIO,
    repeat: -1
}

const GOLD_STONE_FRAMES = [0, 1, 2, 3, 4, 5]

export const GOLD_STONE_ANIMATIONS: AnimationConfig[] = GOLD_STONE_SPRITESHEETS.map(spritesheet => ({
    ...BASE_ANIMATION_CONFIG,
    key: `${spritesheet.key}-idle`,
    spritesheetKey: spritesheet.key,
    framesConfigArray: GOLD_STONE_FRAMES
}))
