import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { BeeAction, BEE_ACTION, BEE_SPRITESHEETS } from "../../spritesheets/units/enemies/bee"

const FRAME_COUNTS: Record<BeeAction, number> = {
    IDLE: 8,
    FLY: 4,
    ATTACK: 12
}

const ONCE_ACTIONS: BeeAction[] = ["ATTACK"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: BeeAction): AnimationConfig {
    const spritesheet = BEE_SPRITESHEETS[action]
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

export const BEE_ANIMATIONS = Object.fromEntries(
    BEE_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<BeeAction, AnimationConfig>

export const BEE_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(BEE_ANIMATIONS)
