import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { ThiefAction, THIEF_ACTION, THIEF_SPRITESHEETS } from "../../spritesheets/units/elves/thief"

const FRAME_COUNTS: Record<ThiefAction, number> = {
    IDLE: 6,
    RUN: 6,
    ATTACK: 6
}

const ONCE_ACTIONS: ThiefAction[] = ["ATTACK"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: ThiefAction): AnimationConfig {
    const spritesheet = THIEF_SPRITESHEETS[action]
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

export const THIEF_ANIMATIONS = Object.fromEntries(
    THIEF_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<ThiefAction, AnimationConfig>

export const THIEF_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(THIEF_ANIMATIONS)
