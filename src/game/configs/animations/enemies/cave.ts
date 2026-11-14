import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../../constants/game"
import { CAVE_SPRITESHEET } from "../../spritesheets/enemies/cave"

export const CAVE_ANIMATION: AnimationConfig = {
    key: CAVE_SPRITESHEET.key,
    spritesheetKey: CAVE_SPRITESHEET.key,
    frameRate: 10 * FRAMERATE_RATIO,
    repeat: -1,
    framesConfigArray: [0, 1, 2, 3, 4, 5, 6, 7]
}
