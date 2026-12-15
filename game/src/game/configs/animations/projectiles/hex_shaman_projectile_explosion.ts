import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { HEX_SHAMAN_PROJECTILE_EXPLOSION_SPRITESHEET } from "../../spritesheets/projectiles/hex_shaman_projectile_explosion"

export const HEX_SHAMAN_PROJECTILE_EXPLOSION_ANIMATION: AnimationConfig = {
    key: "hex-shaman-projectile-explosion",
    spritesheetKey: HEX_SHAMAN_PROJECTILE_EXPLOSION_SPRITESHEET.key,
    repeat: 0,
    frameRate: 15 * FRAMERATE_RATIO,
    framesConfigArray: [0, 1, 2, 3, 4, 5, 6, 7, 8]
}
