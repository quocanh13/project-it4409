import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const SKULL_ACTION = ["IDLE", "RUN", "ATTACK", "GUARD"] as const
export type SkullAction = typeof SKULL_ACTION[number]

const SKULL_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 73,
        width: 74
    },
    scale: 1*SCALE
}

function getSpritesheet(action: SkullAction): SpritesheetConfig {
    const fileName = action.toLowerCase()
    return {
        key: `skull-${fileName}`,
        path: `/assets/enemy/enemies/skull/skull_${fileName}.png`,
        ...SKULL_BASE_SPRITESHEET
    }
}

export const SKULL_SPRITESHEETS = Object.fromEntries(
    SKULL_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<SkullAction, SpritesheetConfig>
