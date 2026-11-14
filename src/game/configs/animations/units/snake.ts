import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../../constants/game"
import { SnakeAction, SNAKE_ACTION, SNAKE_SPRITESHEETS } from "../../spritesheets/units/snake"

const FRAME_COUNTS: Record<SnakeAction, number> = {
    IDLE: 8,
    RUN: 8,
    ATTACK: 6
}

const ONCE_ACTIONS: SnakeAction[] = ["ATTACK"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: SnakeAction): AnimationConfig {
    const spritesheet = SNAKE_SPRITESHEETS[action]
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

export const SNAKE_ANIMATIONS = Object.fromEntries(
    SNAKE_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<SnakeAction, AnimationConfig>

export const SNAKE_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(SNAKE_ANIMATIONS)
