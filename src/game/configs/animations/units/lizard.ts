import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../../constants/game"
import { LizardAction, LIZARD_ACTION, LIZARD_SPRITESHEETS } from "../../spritesheets/units/lizard"

const FRAME_COUNTS: Record<LizardAction, number> = {
    IDLE: 7,
    RUN: 6,
    ATTACK: 9,
    HIT: 2
}

const ONCE_ACTIONS: LizardAction[] = ["ATTACK", "HIT"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: LizardAction): AnimationConfig {
    const spritesheet = LIZARD_SPRITESHEETS[action]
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

export const LIZARD_ANIMATIONS = Object.fromEntries(
    LIZARD_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<LizardAction, AnimationConfig>

export const LIZARD_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(LIZARD_ANIMATIONS)
