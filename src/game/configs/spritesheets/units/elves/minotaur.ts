import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const MINOTAUR_ACTION = ["IDLE", "RUN", "ATTACK", "GUARD"] as const
export type MinotaurAction = typeof MINOTAUR_ACTION[number]

const MINOTAUR_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 320,
        frameWidth: 320
    },
    size: {
        height: 129,
        width: 150
    },
    scale: 1.4*SCALE
}

const MINOTAUR_FILE_NAME: Record<MinotaurAction, string> = {
    IDLE: "idle",
    RUN: "walk",
    ATTACK: "attack",
    GUARD: "guard"
}

function getSpritesheet(action: MinotaurAction): SpritesheetConfig {
    const fileName = MINOTAUR_FILE_NAME[action]
    return {
        key: `minotaur-${action.toLowerCase()}`,
        path: `/assets/enemy/enemies/minotaur/minotaur_${fileName}.png`,
        ...MINOTAUR_BASE_SPRITESHEET
    }
}

export const MINOTAUR_SPRITESHEETS = Object.fromEntries(
    MINOTAUR_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<MinotaurAction, SpritesheetConfig>
