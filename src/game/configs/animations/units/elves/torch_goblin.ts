import { AnimationConfig } from "../../../../types/configs"
import { FRAMERATE_RATIO } from "../../../game"
import {
    TORCH_GOBLIN_ACTION,
    TORCH_GOBLIN_SPRITESHEETS,
    TorchGoblinAction
} from "../../../spritesheets/units/elves/torch_goblin"

const FRAME_COUNTS: Record<TorchGoblinAction, number> = {
    IDLE: 8,
    RUN: 6,
    ATTACK: 8
}

export const TORCH_GOBLIN_ANIMATIONS = Object.fromEntries(
    TORCH_GOBLIN_ACTION.map(action => {
        const spritesheet = TORCH_GOBLIN_SPRITESHEETS[action]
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
) as Record<TorchGoblinAction, AnimationConfig>

export const TORCH_GOBLIN_ANIMATIONS_ARRAY: AnimationConfig[] =
    Object.values(TORCH_GOBLIN_ANIMATIONS)
