import { SCALE } from "../../game"
import { SpritesheetConfig } from "../../../types/configs"

export const HARPOON_SPRITESHEET: SpritesheetConfig = {
    key: "harpoon",
    path: "/assets/enemy/enemies/pirate fish/harpoon shark/harpoon.png",
    scale: 1*SCALE,
    size: {
        width: 58,
        height: 62
    },
    spriteSize: {
        frameHeight: 64,
        frameWidth: 64
    }
}
