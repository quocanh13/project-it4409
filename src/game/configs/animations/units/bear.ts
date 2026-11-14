import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../../constants/game"
import { BearAction, BEAR_ACTION, BEAR_SPRITESHEETS } from "../../spritesheets/units/bear"

const FRAME_COUNTS: Record<BearAction, number> = {
    IDLE: 8,
    RUN: 5,
    ATTACK: 9
}

const ONCE_ACTIONS: BearAction[] = ["ATTACK"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: BearAction): AnimationConfig {
    const spritesheet = BEAR_SPRITESHEETS[action]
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

export const BEAR_ANIMATIONS = Object.fromEntries(
    BEAR_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<BearAction, AnimationConfig>

export const BEAR_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(BEAR_ANIMATIONS)
