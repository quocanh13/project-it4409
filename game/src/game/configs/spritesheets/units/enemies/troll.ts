import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const TROLL_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type TrollAction = typeof TROLL_ACTION[number]

const TROLL_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 384,
        frameWidth: 384
    },
    size: {
        height: 210,
        width: 150
    },
    scale: 1*SCALE
}

const TROLL_FILE_NAME: Record<TrollAction, string> = {
    IDLE: "idle",
    RUN: "walk",
    ATTACK: "attack"
}

function getSpritesheet(action: TrollAction): SpritesheetConfig {
    const fileName = TROLL_FILE_NAME[action]
    return {
        key: `troll-${action.toLowerCase()}`,
        path: `/assets/enemy/enemies/troll/troll_${fileName}.png`,
        ...TROLL_BASE_SPRITESHEET
    }
}

export const TROLL_SPRITESHEETS = Object.fromEntries(
    TROLL_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<TrollAction, SpritesheetConfig>
