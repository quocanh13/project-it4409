import { AnimationConfig } from "../../../../types/configs"
import { FRAMERATE_RATIO } from "../../../game"
import {
    SPEAR_GOBLIN_ACTION,
    SPEAR_GOBLIN_SPRITESHEETS,
    SpearGoblinAction,
    PIG_RIDER_SPEAR_GOBLIN_ACTION,
    PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS,
    PigRiderSpearGoblinAction
} from "../../../spritesheets/units/elves/spear_goblin"

const FRAME_COUNTS: Record<SpearGoblinAction, number> = {
    IDLE: 8,
    RUN: 6,
    ATTACK_FAST: 7,
    ATTACK_STRONG: 8
}

const PIG_RIDER_FRAME_COUNTS: Record<PigRiderSpearGoblinAction, number> = {
    IDLE: 8,
    RUN: 4,
    ATTACK: 7
}

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

export const SPEAR_GOBLIN_ANIMATIONS = Object.fromEntries(
    SPEAR_GOBLIN_ACTION.map(action => {
        const spritesheet = SPEAR_GOBLIN_SPRITESHEETS[action]
        const isAttack = action.startsWith("ATTACK")
        const animation: AnimationConfig = {
            key: spritesheet.key,
            spritesheetKey: spritesheet.key,
            repeat: isAttack ? 0 : -1,
            frameRate: 10 * FRAMERATE_RATIO,
            framesConfigArray: getFrames(FRAME_COUNTS[action])
        }
        return [action, animation]
    })
) as Record<SpearGoblinAction, AnimationConfig>

export const PIG_RIDER_SPEAR_GOBLIN_ANIMATIONS = Object.fromEntries(
    PIG_RIDER_SPEAR_GOBLIN_ACTION.map(action => {
        const spritesheet = PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS[action]
        const animation: AnimationConfig = {
            key: spritesheet.key,
            spritesheetKey: spritesheet.key,
            repeat: action === "ATTACK" ? 0 : -1,
            frameRate: 10 * FRAMERATE_RATIO,
            framesConfigArray: getFrames(PIG_RIDER_FRAME_COUNTS[action])
        }
        return [action, animation]
    })
) as Record<PigRiderSpearGoblinAction, AnimationConfig>

export const SPEAR_GOBLIN_ANIMATIONS_ARRAY: AnimationConfig[] = [
    ...Object.values(SPEAR_GOBLIN_ANIMATIONS),
    ...Object.values(PIG_RIDER_SPEAR_GOBLIN_ANIMATIONS)
]
