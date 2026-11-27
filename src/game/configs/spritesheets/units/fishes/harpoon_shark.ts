import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const HARPOON_SHARK_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type HarpoonSharkAction = typeof HARPOON_SHARK_ACTION[number]

const HARPOON_SHARK_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 79,
        width: 75
    },
    scale: 1*SCALE
}

const HARPOON_SHARK_FILE_NAME: Record<HarpoonSharkAction, string> = {
    IDLE: "idle",
    RUN: "run",
    ATTACK: "throw"
}

function getSpritesheet(action: HarpoonSharkAction): SpritesheetConfig {
    const fileName = HARPOON_SHARK_FILE_NAME[action]
    return {
        key: `harpoon-shark-${action.toLowerCase()}`,
        path: `/assets/enemy/enemies/pirate fish/harpoon shark/harpoon_shark_${fileName}.png`,
        ...HARPOON_SHARK_BASE_SPRITESHEET
    }
}

export const HARPOON_SHARK_SPRITESHEETS = Object.fromEntries(
    HARPOON_SHARK_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<HarpoonSharkAction, SpritesheetConfig>
