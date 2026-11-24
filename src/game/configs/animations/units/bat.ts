import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { BatAction, BAT_ACTION, BAT_SPRITESHEETS } from "../../spritesheets/units/enemies/bat"

const FRAME_COUNTS: Record<BatAction, number> = {
    IDLE: 6,
    FLY: 4,
    ATTACK: 12
}

const ONCE_ACTIONS: BatAction[] = ["ATTACK"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: BatAction): AnimationConfig {
    const spritesheet = BAT_SPRITESHEETS[action]
    const animation: AnimationConfig = {
        key: spritesheet.key,
        spritesheetKey: spritesheet.key,
        ...BASE_ANIMATION_CONFIG,
        framesConfigArray: getFrames(FRAME_COUNTS[action])
    }
    if(ONCE_ACTIONS.includes(action))
        animation.repeat = 0
    return animation
}

export const BAT_ANIMATIONS = Object.fromEntries(
    BAT_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<BatAction, AnimationConfig>

export const BAT_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(BAT_ANIMATIONS)
