import { AnimationConfig } from "../../../types/configs";
import { FRAMERATE_RATIO } from "../../../constants/game";
import { WARRIOR_ACTION, WARRIOR_COLOR, WarriorAction, WarriorColor } from "../../../types/units";
import { WARRIOR_SPRITESHEETS } from "../../spritesheets/units/warrior";


const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getAnimation(
    color: WarriorColor,
    action: WarriorAction
){
    const spritesheet = WARRIOR_SPRITESHEETS[color][action]
    const animation: AnimationConfig = {
        key: `${color.toLowerCase()}-warrior-${action.toLowerCase()}`,
        spritesheetKey: spritesheet.key,
        ...BASE_ANIMATION_CONFIG
    }
    if(action.startsWith("ATTACK"))
        animation.repeat = 0
    return animation
}

function getColoredAnimation(
    color: WarriorColor
){
    return Object.fromEntries(
        WARRIOR_ACTION.map(action => [
            action,
            getAnimation(color, action)
        ])
    ) as Record<WarriorAction, AnimationConfig>;
}

export const WARRIOR_ANIMATION = Object.fromEntries(
    WARRIOR_COLOR.map(color => [
        color,
        getColoredAnimation(color)
    ])
) as Record<WarriorColor, Record<WarriorAction, AnimationConfig>>;