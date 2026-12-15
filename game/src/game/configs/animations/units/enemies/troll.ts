import { AnimationConfig } from "../../../../types/configs"
import { FRAMERATE_RATIO } from "../../../game"
import {
    TROLL_ACTION,
    TROLL_SPRITESHEETS,
    TrollAction
} from "../../../spritesheets/units/enemies/troll"

const FRAME_COUNTS: Record<TrollAction, number> = {
    IDLE: 12,
    RUN: 10,
    ATTACK: 6
}

export const TROLL_ANIMATIONS = Object.fromEntries(
    TROLL_ACTION.map(action => {
        const spritesheet = TROLL_SPRITESHEETS[action]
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
) as Record<TrollAction, AnimationConfig>

export const TROLL_ANIMATIONS_ARRAY: AnimationConfig[] =
    Object.values(TROLL_ANIMATIONS)
