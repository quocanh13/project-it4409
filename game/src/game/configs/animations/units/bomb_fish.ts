import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { BombFishAction, BOMB_FISH_ACTION, BOMB_FISH_SPRITESHEETS } from "../../spritesheets/units/fishes/bomb_fish"

const FRAME_COUNTS: Record<BombFishAction, number> = {
    IDLE: 8,
    RUN: 6,
    ATTACK: 7
}

const ONCE_ACTIONS: BombFishAction[] = ["ATTACK"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: BombFishAction): AnimationConfig {
    const spritesheet = BOMB_FISH_SPRITESHEETS[action]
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

export const BOMB_FISH_ANIMATIONS = Object.fromEntries(
    BOMB_FISH_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<BombFishAction, AnimationConfig>

export const BOMB_FISH_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(BOMB_FISH_ANIMATIONS)
