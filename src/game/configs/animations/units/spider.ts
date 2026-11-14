import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../../constants/game"
import { SpiderAction, SPIDER_ACTION, SPIDER_SPRITESHEETS } from "../../spritesheets/units/spider"

const FRAME_COUNTS: Record<SpiderAction, number> = {
    IDLE: 8,
    RUN: 5,
    ATTACK: 8
}

const ONCE_ACTIONS: SpiderAction[] = ["ATTACK"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: SpiderAction): AnimationConfig {
    const spritesheet = SPIDER_SPRITESHEETS[action]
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

export const SPIDER_ANIMATIONS = Object.fromEntries(
    SPIDER_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<SpiderAction, AnimationConfig>

export const SPIDER_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(SPIDER_ANIMATIONS)
