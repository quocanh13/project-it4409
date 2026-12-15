import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const PANDA_ACTION = ["IDLE", "RUN", "ATTACK", "GUARD"] as const
export type PandaAction = typeof PANDA_ACTION[number]

const PANDA_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 256,
        frameWidth: 256
    },
    size: {
        height: 94,
        width: 113
    },
    scale: 1.4*SCALE
}

function getSpritesheet(action: PandaAction): SpritesheetConfig {
    const fileName = action.toLowerCase()
    return {
        key: `panda-${fileName}`,
        path: `/assets/enemy/enemies/panda/panda_${fileName}.png`,
        ...PANDA_BASE_SPRITESHEET
    }
}

export const PANDA_SPRITESHEETS = Object.fromEntries(
    PANDA_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<PandaAction, SpritesheetConfig>
