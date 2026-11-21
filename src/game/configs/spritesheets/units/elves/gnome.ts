import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const GNOME_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type GnomeAction = typeof GNOME_ACTION[number]

const GNOME_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 70,
        width: 78
    },
    scale: 1*SCALE
}

function getSpritesheet(action: GnomeAction): SpritesheetConfig {
    const fileName = action.toLowerCase()
    return {
        key: `gnome-${fileName}`,
        path: `/assets/enemy/enemies/gnome/gnome_${fileName}.png`,
        ...GNOME_BASE_SPRITESHEET
    }
}

export const GNOME_SPRITESHEETS = Object.fromEntries(
    GNOME_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<GnomeAction, SpritesheetConfig>
