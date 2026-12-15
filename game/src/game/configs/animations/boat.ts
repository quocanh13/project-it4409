import { AnimationConfig } from "../../types/configs";
import { BOAT_IDLE_SPRITESHEET } from "../spritesheets/boat";

export const BOAT_IDLE_ANIMATION: AnimationConfig = {
    key : "boat-idle",
    frameRate : 10,
    repeat : -1,
    spritesheetKey : BOAT_IDLE_SPRITESHEET.key
}