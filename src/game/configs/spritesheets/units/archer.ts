import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"
import { ArcherColor, ArcherAction, ARCHER_ACTION, ARCHER_COLOR } from "../../../types/units"

export const ARCHER_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 86,
        width: 86
    },
    scale: 1*SCALE
}

function getSpritesheet(
    color: ArcherColor,
    action: ArcherAction
){
    const spritesheet: SpritesheetConfig = {
        key: `${color.toLowerCase()}-archer-${action.toLowerCase()}`,
        path: `/assets/units/${color.toLowerCase()} units/archer/archer_${action.toLowerCase()}.png`,
        ...ARCHER_BASE_SPRITESHEET
    }
    return spritesheet
}

function getColoredSpritesheet(color: ArcherColor){
    return Object.fromEntries(
        ARCHER_ACTION.map(action => [
            action,
            getSpritesheet(color, action)
        ])
    ) as Record<ArcherAction, SpritesheetConfig>;
}

export const ARCHER_SPRITESHEETS = Object.fromEntries(
    ARCHER_COLOR.map(color => [
        color,
        getColoredSpritesheet(color)
    ])
) as Record<ArcherColor, Record<ArcherAction, SpritesheetConfig>>;
