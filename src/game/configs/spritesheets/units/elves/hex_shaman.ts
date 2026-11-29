import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const HEX_SHAMAN_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type HexShamanAction = typeof HEX_SHAMAN_ACTION[number]

const HEX_SHAMAN_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 82,
        width: 82
    },
    scale: 1*SCALE
}

const HEX_SHAMAN_FILE_NAME: Record<HexShamanAction, string> = {
    IDLE: "idle",
    RUN: "run",
    ATTACK: "attack"
}

function getSpritesheet(action: HexShamanAction): SpritesheetConfig {
    const fileName = HEX_SHAMAN_FILE_NAME[action]
    return {
        key: `hex-shaman-${action.toLowerCase()}`,
        path: `/assets/enemy/enemies/goblin raiders/hex shaman/hex_shaman_${fileName}.png`,
        ...HEX_SHAMAN_BASE_SPRITESHEET
    }
}

export const HEX_SHAMAN_SPRITESHEETS = Object.fromEntries(
    HEX_SHAMAN_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<HexShamanAction, SpritesheetConfig>
