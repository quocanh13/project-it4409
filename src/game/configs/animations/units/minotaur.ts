import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { MinotaurAction, MINOTAUR_ACTION, MINOTAUR_SPRITESHEETS } from "../../spritesheets/units/elves/minotaur"

const FRAME_COUNTS: Record<MinotaurAction, number> = {
    IDLE: 16,
    RUN: 8,
    ATTACK: 12,
    GUARD: 11
}

const ONCE_ACTIONS: MinotaurAction[] = ["ATTACK", "GUARD"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: MinotaurAction): AnimationConfig {
    const spritesheet = MINOTAUR_SPRITESHEETS[action]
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

export const MINOTAUR_ANIMATIONS = Object.fromEntries(
    MINOTAUR_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<MinotaurAction, AnimationConfig>

export const MINOTAUR_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(MINOTAUR_ANIMATIONS)
