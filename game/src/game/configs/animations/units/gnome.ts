import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../game"
import { GnomeAction, GNOME_ACTION, GNOME_SPRITESHEETS } from "../../spritesheets/units/elves/gnome"

const FRAME_COUNTS: Record<GnomeAction, number> = {
    IDLE: 8,
    RUN: 6,
    ATTACK: 7
}

const ONCE_ACTIONS: GnomeAction[] = ["ATTACK"]

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(action: GnomeAction): AnimationConfig {
    const spritesheet = GNOME_SPRITESHEETS[action]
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

export const GNOME_ANIMATIONS = Object.fromEntries(
    GNOME_ACTION.map(action => [
        action,
        getAnimation(action)
    ])
) as Record<GnomeAction, AnimationConfig>

export const GNOME_ANIMATIONS_ARRAY: AnimationConfig[] = Object.values(GNOME_ANIMATIONS)
