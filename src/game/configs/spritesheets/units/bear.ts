import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"

export const BEAR_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type BearAction = typeof BEAR_ACTION[number]

const BEAR_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 256,
        frameWidth: 256
    },
    size: {
        height: 92,
        width: 119
    },
    scale: 1.4*SCALE
}

function getSpritesheet(action: BearAction): SpritesheetConfig {
    const fileName = action.toLowerCase()
    return {
        key: `bear-${fileName}`,
        path: `/assets/enemy/enemies/caveborn/bear/bear_${fileName}.png`,
        ...BEAR_BASE_SPRITESHEET
    }
}

export const BEAR_SPRITESHEETS = Object.fromEntries(
    BEAR_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<BearAction, SpritesheetConfig>
