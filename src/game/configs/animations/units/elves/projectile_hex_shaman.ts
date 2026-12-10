import { AnimationConfig } from "../../../../types/configs"
import { FRAMERATE_RATIO } from "../../../game"
import {
    PROJECTILE_HEX_SHAMAN_ACTION,
    PROJECTILE_HEX_SHAMAN_SPRITESHEETS,
    ProjectileHexShamanAction
} from "../../../spritesheets/units/elves/projectile_hex_shaman"

const FRAME_COUNTS: Record<ProjectileHexShamanAction, number> = {
    IDLE: 8,
    RUN: 4,
    ATTACK: 10
}

export const PROJECTILE_HEX_SHAMAN_ANIMATIONS = Object.fromEntries(
    PROJECTILE_HEX_SHAMAN_ACTION.map(action => {
        const spritesheet = PROJECTILE_HEX_SHAMAN_SPRITESHEETS[action]
        const animation: AnimationConfig = {
            key: spritesheet.key,
            spritesheetKey: spritesheet.key,
            repeat: action === "ATTACK" ? 0 : -1,
            frameRate: 10 * FRAMERATE_RATIO,
            framesConfigArray: Array.from(
                { length: FRAME_COUNTS[action] },
                (_, index) => index
            )
        }
        return [action, animation]
    })
) as Record<ProjectileHexShamanAction, AnimationConfig>

export const PROJECTILE_HEX_SHAMAN_ANIMATIONS_ARRAY: AnimationConfig[] =
    Object.values(PROJECTILE_HEX_SHAMAN_ANIMATIONS)
