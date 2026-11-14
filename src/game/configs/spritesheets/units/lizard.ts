import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"

export const LIZARD_ACTION = ["IDLE", "RUN", "ATTACK", "HIT"] as const
export type LizardAction = typeof LIZARD_ACTION[number]

const LIZARD_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 127,
        width: 81
    },
    scale: 1*SCALE
}

function getSpritesheet(action: LizardAction): SpritesheetConfig {
    const fileName = action.toLowerCase()
    return {
        key: `lizard-${fileName}`,
        path: `/assets/enemy/enemies/caveborn/lizard/lizard_${fileName}.png`,
        ...LIZARD_BASE_SPRITESHEET
    }
}

export const LIZARD_SPRITESHEETS = Object.fromEntries(
    LIZARD_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<LizardAction, SpritesheetConfig>
