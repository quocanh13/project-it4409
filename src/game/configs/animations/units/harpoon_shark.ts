import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { HarpoonSharkAction, HARPOON_SHARK_ACTION, HARPOON_SHARK_SPRITESHEETS } from "../../spritesheets/units/fishes/harpoon_shark"

const FRAME_COUNTS: Record<HarpoonSharkAction, number> = {
    IDLE: 8,
    RUN: 6,
    ATTACK: 8
}

const ONCE_ACTIONS: HarpoonSharkAction[] = ["ATTACK"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: HarpoonSharkAction): AnimationConfig {
    const spritesheet = HARPOON_SHARK_SPRITESHEETS[action]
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

export const HARPOON_SHARK_ANIMATIONS = Object.fromEntries(
    HARPOON_SHARK_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<HarpoonSharkAction, AnimationConfig>

export const HARPOON_SHARK_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(HARPOON_SHARK_ANIMATIONS)
