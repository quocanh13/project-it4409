import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { BOMB_FUSELIT_SPRITESHEET, BOMB_SPINNING_SPRITESHEET } from "../../spritesheets/projectiles/bomb"

const FRAMES = Array.from({ length: 4 }, (_, index) => index)

export const BOMB_SPINNING_ANIMATION: AnimationConfig = {
    key: "bomb-spinning",
    spritesheetKey: BOMB_SPINNING_SPRITESHEET.key,
    repeat: -1,
    frameRate: 15 * FRAMERATE_RATIO,
    framesConfigArray: FRAMES
}

export const BOMB_FUSELIT_ANIMATION: AnimationConfig = {
    key: "bomb-fuselit",
    spritesheetKey: BOMB_FUSELIT_SPRITESHEET.key,
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO,
    framesConfigArray: FRAMES
}
