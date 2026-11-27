import { SCALE } from "../../game"
import { SpritesheetConfig } from "../../../types/configs"

export const BOMB_IDLE_SPRITESHEET: SpritesheetConfig = {
    key: "bomb-spinning",
    path: "/assets/enemy/enemies/pirate fish/bomb/bomb_idle.png",
    scale: 1*SCALE,
    size: {
        width: 41,
        height: 48
    },
    spriteSize: {
        frameHeight: 128,
        frameWidth: 128
    }
}

export const BOMB_SPINNING_SPRITESHEET: SpritesheetConfig = {
    key: "bomb-spinning",
    path: "/assets/enemy/enemies/pirate fish/bomb/bomb_spinning.png",
    scale: 1*SCALE,
    size: {
        width: 41,
        height: 48
    },
    spriteSize: {
        frameHeight: 128,
        frameWidth: 128
    }
}

export const BOMB_FUSELIT_SPRITESHEET: SpritesheetConfig = {
    key: "bomb-fuselit",
    path: "/assets/enemy/enemies/pirate fish/bomb/bomb_fuselit.png",
    scale: 1*SCALE,
    size: {
        width: 42,
        height: 62
    },
    spriteSize: {
        frameHeight: 128,
        frameWidth: 128
    }
}
