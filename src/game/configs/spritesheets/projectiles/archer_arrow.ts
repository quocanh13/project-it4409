import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"

export const ARCHER_ARROW_SPRITESHEET: SpritesheetConfig = {
    key: "arrow",
    path: "/assets/units/blue units/archer/arrow.png",
    scale: 1*SCALE,
    size: {
        width: 43,
        height: 12
    },
    spriteSize: {
        frameHeight: 64,
        frameWidth: 64
    }
}
