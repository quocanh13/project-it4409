import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../../constants/game"
import { TurtleAction, TURTLE_ACTION, TURTLE_SPRITESHEETS } from "../../spritesheets/units/turtle"

const FRAME_COUNTS: Record<TurtleAction, number> = {
    IDLE: 10,
    RUN: 7,
    ATTACK: 10,
    GUARD_IN: 6,
    GUARD_OUT: 3
}

const ONCE_ACTIONS: TurtleAction[] = ["ATTACK", "GUARD_IN", "GUARD_OUT"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: TurtleAction): AnimationConfig {
    const spritesheet = TURTLE_SPRITESHEETS[action]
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

export const TURTLE_ANIMATIONS = Object.fromEntries(
    TURTLE_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<TurtleAction, AnimationConfig>

export const TURTLE_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(TURTLE_ANIMATIONS)
