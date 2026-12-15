import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const PROJECTILE_HEX_SHAMAN_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type ProjectileHexShamanAction = typeof PROJECTILE_HEX_SHAMAN_ACTION[number]

const PROJECTILE_HEX_SHAMAN_BASE_SPRITESHEET = {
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

const PROJECTILE_HEX_SHAMAN_FILE_NAME: Record<ProjectileHexShamanAction, string> = {
    IDLE: "idle",
    RUN: "run",
    ATTACK: "attack"
}

function getSpritesheet(action: ProjectileHexShamanAction): SpritesheetConfig {
    const fileName = PROJECTILE_HEX_SHAMAN_FILE_NAME[action]
    return {
        key: `projectile-hex-shaman-${action.toLowerCase()}`,
        path: `/assets/enemy/enemies/goblin raiders/projectile hex shaman/hex_shaman_${fileName}.png`,
        ...PROJECTILE_HEX_SHAMAN_BASE_SPRITESHEET
    }
}

export const PROJECTILE_HEX_SHAMAN_SPRITESHEETS = Object.fromEntries(
    PROJECTILE_HEX_SHAMAN_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<ProjectileHexShamanAction, SpritesheetConfig>
