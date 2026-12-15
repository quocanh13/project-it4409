import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { PandaAction, PANDA_ACTION, PANDA_SPRITESHEETS } from "../../spritesheets/units/animals/panda"

const FRAME_COUNTS: Record<PandaAction, number> = {
    IDLE: 10,
    RUN: 6,
    ATTACK: 13,
    GUARD: 8
}

const ONCE_ACTIONS: PandaAction[] = ["ATTACK", "GUARD"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: PandaAction): AnimationConfig {
    const spritesheet = PANDA_SPRITESHEETS[action]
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

export const PANDA_ANIMATIONS = Object.fromEntries(
    PANDA_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<PandaAction, AnimationConfig>

export const PANDA_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(PANDA_ANIMATIONS)
