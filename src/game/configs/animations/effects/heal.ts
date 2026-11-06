import { AnimationConfig } from "../../../types/configs";
import { HEAL_SPRITESHEET } from "../../spritesheets/effects/heal";

export const HEAL_ANIMATION: AnimationConfig = {
    key: "heal-effect",
    spritesheetKey: HEAL_SPRITESHEET.key,
    repeat: 0,
    frameRate: 10
}
