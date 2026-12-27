import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const IMP_ACTION = ["IDLE", "FLY", "ATTACK"] as const
export type ImpAction = typeof IMP_ACTION[number]

const IMP_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 128,
        frameWidth: 128
    },
    size: {
        height: 73,
        width: 75
    },
    scale: 1.2*SCALE
}

function getSpritesheet(action: ImpAction): SpritesheetConfig {
    const fileName = action.toLowerCase()
    return {
        key: `imp-${fileName}`,
        path: `/assets/enemy/enemies/imp/imp_${fileName}.png`,
        ...IMP_BASE_SPRITESHEET
    }
}

export const IMP_SPRITESHEETS = Object.fromEntries(
    IMP_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<ImpAction, SpritesheetConfig>
