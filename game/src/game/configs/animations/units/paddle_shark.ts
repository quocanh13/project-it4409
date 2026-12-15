import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import {
    PADDLE_SHARK_ACTION,
    PADDLE_SHARK_SPRITESHEETS,
    PaddleSharkAction
} from "../../spritesheets/units/fishes/paddle_shark"

const FRAME_COUNTS: Record<PaddleSharkAction, number> = {
    IDLE: 8,
    RUN: 6,
    ATTACK: 6,
    ROW: 7
}

export const PADDLE_SHARK_ANIMATIONS = Object.fromEntries(
    PADDLE_SHARK_ACTION.map(action => {
        const spritesheet = PADDLE_SHARK_SPRITESHEETS[action]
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
) as Record<PaddleSharkAction, AnimationConfig>

export const PADDLE_SHARK_ANIMATIONS_ARRAY: AnimationConfig[] =
    Object.values(PADDLE_SHARK_ANIMATIONS)
