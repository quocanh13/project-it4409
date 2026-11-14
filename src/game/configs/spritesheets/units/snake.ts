import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"

export const SNAKE_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type SnakeAction = typeof SNAKE_ACTION[number]

const SNAKE_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 58,
        width: 112
    },
    scale: 1*SCALE
}

function getSpritesheet(action: SnakeAction): SpritesheetConfig {
    const fileName = action.toLowerCase()
    return {
        key: `snake-${fileName}`,
        path: `/assets/enemy/enemies/caveborn/snake/snake_${fileName}.png`,
        ...SNAKE_BASE_SPRITESHEET
    }
}

export const SNAKE_SPRITESHEETS = Object.fromEntries(
    SNAKE_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<SnakeAction, SpritesheetConfig>
