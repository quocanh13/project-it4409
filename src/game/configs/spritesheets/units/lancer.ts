import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"
import { LancerColor, LancerAction, LANCER_ACTION, LANCER_COLOR } from "../../../types/units"

export const LANCER_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 320,
        frameWidth: 320
    },
    size: {
        height: 86,
        width: 86
    },
    scale: 1*SCALE
}

function getSpritesheet(
    color: LancerColor,
    action: LancerAction
){
    const spritesheet: SpritesheetConfig = {
        key: `${color.toLowerCase()}-lancer-${action.toLowerCase()}`,
        path: `/assets/units/${color.toLowerCase()} units/lancer/lancer_${action.toLowerCase()}.png`,
        ...LANCER_BASE_SPRITESHEET
    }
    return spritesheet
}

function getColoredSpritesheet(color: LancerColor){
    return Object.fromEntries(
        LANCER_ACTION.map(action => [
            action,
            getSpritesheet(color, action)
        ])
    ) as Record<LancerAction, SpritesheetConfig>;
}

export const LANCER_SPRITESHEETS = Object.fromEntries(
    LANCER_COLOR.map(color => [
        color,
        getColoredSpritesheet(color)
    ])
) as Record<LancerColor, Record<LancerAction, SpritesheetConfig>>;
