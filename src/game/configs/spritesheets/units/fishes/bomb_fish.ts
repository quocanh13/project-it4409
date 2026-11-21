import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const BOMB_FISH_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type BombFishAction = typeof BOMB_FISH_ACTION[number]

const BOMB_FISH_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 68,
        width: 70
    },
    scale: 1*SCALE
}

const BOMB_FISH_FILE_NAME: Record<BombFishAction, string> = {
    IDLE: "idle",
    RUN: "run",
    ATTACK: "shoot"
}

function getSpritesheet(action: BombFishAction): SpritesheetConfig {
    const fileName = BOMB_FISH_FILE_NAME[action]
    return {
        key: `bomb-fish-${action.toLowerCase()}`,
        path: `/assets/enemy/enemies/pirate fish/bomb fish/bomb_fish_${fileName}.png`,
        ...BOMB_FISH_BASE_SPRITESHEET
    }
}

export const BOMB_FISH_SPRITESHEETS = Object.fromEntries(
    BOMB_FISH_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<BombFishAction, SpritesheetConfig>
