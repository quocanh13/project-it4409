import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { ImpAction, IMP_ACTION, IMP_SPRITESHEETS } from "../../spritesheets/units/enemies/imp"

const FRAME_COUNTS: Record<ImpAction, number> = {
    IDLE: 8,
    FLY: 6,
    ATTACK: 24
}

const ONCE_ACTIONS: ImpAction[] = ["ATTACK"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: ImpAction): AnimationConfig {
    const spritesheet = IMP_SPRITESHEETS[action]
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

export const IMP_ANIMATIONS = Object.fromEntries(
    IMP_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<ImpAction, AnimationConfig>

export const IMP_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(IMP_ANIMATIONS)
