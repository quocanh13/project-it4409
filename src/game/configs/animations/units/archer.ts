import { AnimationConfig } from "../../../types/configs";
import { FRAMERATE_RATIO } from "../../../constants/game";
import { ArcherAction, ArcherColor, ARCHER_ACTION, ARCHER_COLOR } from "../../../types/units";
import { ARCHER_SPRITESHEETS } from "../../spritesheets/units/archer";

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getAnimation(
    color: ArcherColor,
    action: ArcherAction
){
    const spritesheet = ARCHER_SPRITESHEETS[color][action]
    const animation: AnimationConfig = {
        key: `${color.toLowerCase()}-archer-${action.toLowerCase()}`,
        spritesheetKey: spritesheet.key,
        ...BASE_ANIMATION_CONFIG
    }
    if(action == "SHOOT")
        animation.repeat = 0
    return animation
}

function getColoredAnimation(
    color: ArcherColor
){
    return Object.fromEntries(
        ARCHER_ACTION.map(action => [
            action,
            getAnimation(color, action)
        ])
    ) as Record<ArcherAction, AnimationConfig>;
}

export const ARCHER_ANIMATIONS = Object.fromEntries(
    ARCHER_COLOR.map(color => [
        color,
        getColoredAnimation(color)
    ])
) as Record<ArcherColor, Record<ArcherAction, AnimationConfig>>;
