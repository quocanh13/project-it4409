import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const BEE_ACTION = ["IDLE", "FLY", "ATTACK"] as const
export type BeeAction = typeof BEE_ACTION[number]

const BEE_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 160,
        frameWidth: 160
    },
    size: {
        height: 84,
        width: 93
    },
    scale: 1*SCALE
}

function getSpritesheet(action: BeeAction): SpritesheetConfig {
    const fileName = action.toLowerCase()
    return {
        key: `bee-${fileName}`,
        path: `/assets/enemy/enemies/bee/bee_${fileName}.png`,
        ...BEE_BASE_SPRITESHEET
    }
}

export const BEE_SPRITESHEETS = Object.fromEntries(
    BEE_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<BeeAction, SpritesheetConfig>
