import { AnimationConfig } from "../../../types/configs"
import { FRAMERATE_RATIO } from "../../../constants/game"
import { CAVEBORN_UNIT_TYPE, CavebornAction, CavebornUnitType } from "../../../types/enemies"
import { CAVEBORN_ACTIONS, CAVEBORN_SPRITESHEETS } from "../../spritesheets/enemies/caveborn"

const FRAME_COUNTS: Record<CavebornUnitType, Partial<Record<CavebornAction, number>>> = {
    BEAR: { IDLE: 8, RUN: 5, ATTACK: 9 },
    LIZARD: { IDLE: 7, RUN: 6, ATTACK: 9, HIT: 2 },
    SNAKE: { IDLE: 8, RUN: 8, ATTACK: 6 },
    SPIDER: { IDLE: 8, RUN: 5, ATTACK: 8 },
    TURTLE: { IDLE: 10, RUN: 7, ATTACK: 10, GUARD_IN: 6, GUARD_OUT: 3 }
}

const ONCE_ACTIONS: CavebornAction[] = ["ATTACK", "HIT", "GUARD_IN", "GUARD_OUT"]

function getFrames(count: number): number[] {
    return Array.from({ length: count }, (_, index) => index)
}

function getAnimation(type: CavebornUnitType, action: CavebornAction): AnimationConfig {
    const spritesheet = CAVEBORN_SPRITESHEETS[type][action]
    return {
        key: spritesheet.key,
        spritesheetKey: spritesheet.key,
        frameRate: 10 * FRAMERATE_RATIO,
        repeat: ONCE_ACTIONS.includes(action) ? 0 : -1,
        framesConfigArray: getFrames(FRAME_COUNTS[type][action]!)
    }
}

export const CAVEBORN_ANIMATIONS = Object.fromEntries(
    CAVEBORN_UNIT_TYPE.map(type => [
        type,
        Object.fromEntries(
            CAVEBORN_ACTIONS[type].map(action => [
                action,
                getAnimation(type, action)
            ])
        )
    ])
) as Record<CavebornUnitType, Record<CavebornAction, AnimationConfig>>

export const CAVEBORN_ANIMATIONS_ARRAY: AnimationConfig[] =
    CAVEBORN_UNIT_TYPE.flatMap(type => Object.values(CAVEBORN_ANIMATIONS[type]))
