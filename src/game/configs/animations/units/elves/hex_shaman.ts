import { AnimationConfig } from "../../../../types/configs"
import { FRAMERATE_RATIO } from "../../../game"
import {
    HEX_SHAMAN_ACTION,
    HEX_SHAMAN_SPRITESHEETS,
    HexShamanAction
} from "../../../spritesheets/units/elves/hex_shaman"

const FRAME_COUNTS: Record<HexShamanAction, number> = {
    IDLE: 8,
    RUN: 4,
    ATTACK: 10
}

export const HEX_SHAMAN_ANIMATIONS = Object.fromEntries(
    HEX_SHAMAN_ACTION.map(action => {
        const spritesheet = HEX_SHAMAN_SPRITESHEETS[action]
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
) as Record<HexShamanAction, AnimationConfig>

export const HEX_SHAMAN_ANIMATIONS_ARRAY: AnimationConfig[] =
    Object.values(HEX_SHAMAN_ANIMATIONS)
