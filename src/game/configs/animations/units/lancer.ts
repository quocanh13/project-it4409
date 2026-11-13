import { AnimationConfig } from "../../../types/configs";
import { FRAMERATE_RATIO } from "../../../constants/game";
import { LancerAction, LancerColor, LANCER_ACTION, LANCER_COLOR } from "../../../types/units";
import { LANCER_SPRITESHEETS } from "../../spritesheets/units/lancer";

const BASE_ANIMATION_CONFIG = {
    repeat: -1,
    frameRate: 10 * FRAMERATE_RATIO
}

function getAnimation(
    color: LancerColor,
    action: LancerAction
){
    const spritesheet = LANCER_SPRITESHEETS[color][action]
    const animation: AnimationConfig = {
        key: `${color.toLowerCase()}-lancer-${action.toLowerCase()}`,
        spritesheetKey: spritesheet.key,
        ...BASE_ANIMATION_CONFIG
    }
    if(action.endsWith("_ATTACK"))
        animation.repeat = 0
    return animation
}

function getColoredAnimation(
    color: LancerColor
){
    return Object.fromEntries(
        LANCER_ACTION.map(action => [
            action,
            getAnimation(color, action)
        ])
    ) as Record<LancerAction, AnimationConfig>;
}

export const LANCER_ANIMATIONS = Object.fromEntries(
    LANCER_COLOR.map(color => [
        color,
        getColoredAnimation(color)
    ])
) as Record<LancerColor, Record<LancerAction, AnimationConfig>>;
