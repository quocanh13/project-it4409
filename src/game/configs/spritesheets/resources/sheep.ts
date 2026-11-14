import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"

const SHEEP_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 128,
        frameWidth: 128
    },
    size: {
        height: 47,
        width: 52
    },
    scale: 1*SCALE
}

export const SHEEP_IDLE_SPRITESHEET: SpritesheetConfig = {
    key: "sheep-idle",
    path: "/assets/terrain/resources/meat/sheep/sheep_idle.png",
    ...SHEEP_BASE_SPRITESHEET
}

export const SHEEP_MOVE_SPRITESHEET: SpritesheetConfig = {
    key: "sheep-move",
    path: "/assets/terrain/resources/meat/sheep/sheep_move.png",
    ...SHEEP_BASE_SPRITESHEET
}

export const SHEEP_GRASS_SPRITESHEET: SpritesheetConfig = {
    key: "sheep-grass",
    path: "/assets/terrain/resources/meat/sheep/sheep_grass.png",
    ...SHEEP_BASE_SPRITESHEET
}
