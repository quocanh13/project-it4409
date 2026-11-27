import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const THIEF_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type ThiefAction = typeof THIEF_ACTION[number]

const THIEF_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 76,
        width: 77
    },
    scale: 1*SCALE
}

function getSpritesheet(action: ThiefAction): SpritesheetConfig {
    const fileName = action.toLowerCase()
    return {
        key: `thief-${fileName}`,
        path: `/assets/enemy/enemies/thief/thief_${fileName}.png`,
        ...THIEF_BASE_SPRITESHEET
    }
}

export const THIEF_SPRITESHEETS = Object.fromEntries(
    THIEF_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<ThiefAction, SpritesheetConfig>
