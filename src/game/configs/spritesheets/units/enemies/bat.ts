import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const BAT_ACTION = ["IDLE", "FLY", "ATTACK"] as const
export type BatAction = typeof BAT_ACTION[number]

const BAT_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 160,
        frameWidth: 160
    },
    size: {
        height: 82,
        width: 133
    },
    scale: 1*SCALE
}

function getSpritesheet(action: BatAction): SpritesheetConfig {
    const fileName = action.toLowerCase()
    return {
        key: `bat-${fileName}`,
        path: `/assets/enemy/enemies/bat/bat_${fileName}.png`,
        ...BAT_BASE_SPRITESHEET
    }
}

export const BAT_SPRITESHEETS = Object.fromEntries(
    BAT_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<BatAction, SpritesheetConfig>
