import { AnimationConfig } from "../../../types/configs";
import { FRAMERATE_RATIO } from "../../../constants/game";
import { MonkAction, MonkColor, MONK_ACTION, MONK_COLOR } from "../../../types/units";
import { MONK_SPRITESHEETS } from "../../spritesheets/units/monk";

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getAnimation(
    color: MonkColor,
    action: MonkAction
){
    const spritesheet = MONK_SPRITESHEETS[color][action]
    const animation: AnimationConfig = {
        key: `${color.toLowerCase()}-monk-${action.toLowerCase()}`,
        spritesheetKey: spritesheet.key,
        ...BASE_ANIMATION_CONFIG
    }
    if(action.startsWith("HEAL"))
        animation.repeat = 0
    return animation
}

function getColoredAnimation(
    color: MonkColor
){
    return Object.fromEntries(
        MONK_ACTION.map(action => [
            action,
            getAnimation(color, action)
        ])
    ) as Record<MonkAction, AnimationConfig>;
}

export const MONK_ANIMATIONS = Object.fromEntries(
    MONK_COLOR.map(color => [
        color,
        getColoredAnimation(color)
    ])
) as Record<MonkColor, Record<MonkAction, AnimationConfig>>;