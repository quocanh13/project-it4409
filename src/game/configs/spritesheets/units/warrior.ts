import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"
import { WarriorColor, WarriorAction, WARRIOR_ACTION, WARRIOR_COLOR } from "../../../types/units"

export const WARRIOR_BASE_SPRITESHEET = {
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
    color: WarriorColor,
    action: WarriorAction
){
    const spritesheet: SpritesheetConfig = {
        key: `${color.toLowerCase()}-warrior-${action.toLowerCase()}`,
        path: `/assets/units/${color.toLowerCase()} units/warrior/warrior_${action.toLowerCase()}.png`,
        ...WARRIOR_BASE_SPRITESHEET
    }
    return spritesheet
}

function getColoredSpritesheet(color: WarriorColor){
    return Object.fromEntries(
        WARRIOR_ACTION.map(action => [
            action,
            getSpritesheet(color, action)
        ])
    ) as Record<WarriorAction, SpritesheetConfig>;
}

export const WARRIOR_SPRITESHEETS = Object.fromEntries(
    WARRIOR_COLOR.map(color => [
        color,
        getColoredSpritesheet(color)
    ])
) as Record<WarriorColor, Record<WarriorAction, SpritesheetConfig>>;
