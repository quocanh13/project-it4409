import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { SkullAction, SKULL_ACTION, SKULL_SPRITESHEETS } from "../../spritesheets/units/elves/skull"

const FRAME_COUNTS: Record<SkullAction, number> = {
    IDLE: 8,
    RUN: 6,
    ATTACK: 7,
    GUARD: 7
}

const ONCE_ACTIONS: SkullAction[] = ["ATTACK", "GUARD"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: SkullAction): AnimationConfig {
    const spritesheet = SKULL_SPRITESHEETS[action]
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

export const SKULL_ANIMATIONS = Object.fromEntries(
    SKULL_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<SkullAction, AnimationConfig>

export const SKULL_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(SKULL_ANIMATIONS)
