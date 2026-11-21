import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { GNOLL_BONE_SPRITESHEET } from "../../spritesheets/projectiles/gnoll_bone"

export const GNOLL_BONE_ANIMATION: AnimationConfig = {
    key: "gnoll-bone",
    spritesheetKey: GNOLL_BONE_SPRITESHEET.key,
    repeat: -1,
    frameRate: 15 * FRAMERATE_RATIO,
    framesConfigArray: Array.from({ length: 4 }, (_, index) => index)
}
