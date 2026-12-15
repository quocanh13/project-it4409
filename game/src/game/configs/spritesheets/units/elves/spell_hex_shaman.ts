import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const SPELL_HEX_SHAMAN_ACTION = [
    "IDLE",
    "RUN",
    "TRANSFORMATION_SPELL",
    "EXPLOSION_SPELL"
] as const
export type SpellHexShamanAction = typeof SPELL_HEX_SHAMAN_ACTION[number]

const SPELL_HEX_SHAMAN_BASE_SPRITESHEET = {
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

const SPELL_HEX_SHAMAN_FILE_NAME: Record<SpellHexShamanAction, string> = {
    IDLE: "idle",
    RUN: "run",
    TRANSFORMATION_SPELL: "transformation_spell",
    EXPLOSION_SPELL: "explosion_spell"
}

function getSpritesheet(action: SpellHexShamanAction): SpritesheetConfig {
    const fileName = SPELL_HEX_SHAMAN_FILE_NAME[action]
    return {
        key: `spell-hex-shaman-${action.toLowerCase()}`,
        path: `/assets/enemy/enemies/goblin raiders/spell hex shaman/hex_shaman_${fileName}.png`,
        ...SPELL_HEX_SHAMAN_BASE_SPRITESHEET
    }
}

export const SPELL_HEX_SHAMAN_SPRITESHEETS = Object.fromEntries(
    SPELL_HEX_SHAMAN_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<SpellHexShamanAction, SpritesheetConfig>
