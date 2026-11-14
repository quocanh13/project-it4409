import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"

export const SPIDER_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type SpiderAction = typeof SPIDER_ACTION[number]

const SPIDER_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 85,
        width: 92
    },
    scale: 1*SCALE
}

function getSpritesheet(action: SpiderAction): SpritesheetConfig {
    const fileName = action.toLowerCase()
    return {
        key: `spider-${fileName}`,
        path: `/assets/enemy/enemies/caveborn/spider/spider_${fileName}.png`,
        ...SPIDER_BASE_SPRITESHEET
    }
}

export const SPIDER_SPRITESHEETS = Object.fromEntries(
    SPIDER_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<SpiderAction, SpritesheetConfig>
