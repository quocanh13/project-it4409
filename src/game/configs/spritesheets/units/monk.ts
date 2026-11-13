import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"
import { MonkColor, MonkAction, MONK_ACTION, MONK_COLOR } from "../../../types/units"

export const MONK_BASE_SPRITESHEET = {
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
    color: MonkColor,
    action: MonkAction
){
    const spritesheet: SpritesheetConfig = {
        key: `${color.toLowerCase()}-monk-${action.toLowerCase()}`,
        path: `/assets/units/${color.toLowerCase()} units/monk/${action.toLowerCase()}.png`,
        ...MONK_BASE_SPRITESHEET
    }
    return spritesheet
}

function getColoredSpritesheet(color: MonkColor){
    return Object.fromEntries(
        MONK_ACTION.map(action => [
            action,
            getSpritesheet(color, action)
        ])
    ) as Record<MonkAction, SpritesheetConfig>;
}

export const MONK_SPRITESHEETS = Object.fromEntries(
    MONK_COLOR.map(color => [
        color,
        getColoredSpritesheet(color)
    ])
) as Record<MonkColor, Record<MonkAction, SpritesheetConfig>>;
