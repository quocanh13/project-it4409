import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { HEX_SHAMAN_PROJECTILE_SPRITESHEET } from "../../spritesheets/projectiles/hex_shaman_projectile"

export const HEX_SHAMAN_PROJECTILE_ANIMATION: AnimationConfig = {
    key: "hex-shaman-projectile",
    spritesheetKey: HEX_SHAMAN_PROJECTILE_SPRITESHEET.key,
    repeat: -1,
    frameRate: 12 * FRAMERATE_RATIO,
    framesConfigArray: [0, 1, 2]
}
