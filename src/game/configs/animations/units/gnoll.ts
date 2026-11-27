import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { GnollAction, GNOLL_ACTION, GNOLL_SPRITESHEETS } from "../../spritesheets/units/elves/gnoll"

const FRAME_COUNTS: Record<GnollAction, number> = {
    IDLE: 6,
    RUN: 8,
    ATTACK: 8,
    HIT: 2
}

const ONCE_ACTIONS: GnollAction[] = ["ATTACK", "HIT"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: GnollAction): AnimationConfig {
    const spritesheet = GNOLL_SPRITESHEETS[action]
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

export const GNOLL_ANIMATIONS = Object.fromEntries(
    GNOLL_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<GnollAction, AnimationConfig>

export const GNOLL_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(GNOLL_ANIMATIONS)
