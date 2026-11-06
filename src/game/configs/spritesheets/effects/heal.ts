import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"

export const HEAL_SPRITESHEET: SpritesheetConfig = {
    key: "heal-effect",
    path: "/assets/units/black units/monk/heal_effect.png",
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 192,
        width: 192
    },
    scale: 1*SCALE
}
