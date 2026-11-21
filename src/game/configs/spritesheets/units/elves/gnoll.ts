import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const GNOLL_ACTION = ["IDLE", "RUN", "ATTACK", "HIT"] as const
export type GnollAction = typeof GNOLL_ACTION[number]

const GNOLL_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 75,
        width: 104
    },
    scale: 1*SCALE
}

const GNOLL_FILE_NAME: Record<GnollAction, string> = {
    IDLE: "idle",
    RUN: "walk",
    ATTACK: "throw",
    HIT: "hit"
}

function getSpritesheet(action: GnollAction): SpritesheetConfig {
    const fileName = GNOLL_FILE_NAME[action]
    return {
        key: `gnoll-${action.toLowerCase()}`,
        path: `/assets/enemy/enemies/gnoll/gnoll_${fileName}.png`,
        ...GNOLL_BASE_SPRITESHEET
    }
}

export const GNOLL_SPRITESHEETS = Object.fromEntries(
    GNOLL_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<GnollAction, SpritesheetConfig>
