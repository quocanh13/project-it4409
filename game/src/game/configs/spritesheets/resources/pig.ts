import { SCALE } from "../../game"
import { SpritesheetConfig } from "../../../types/configs"

const PIG_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 55,
        width: 62
    },
    scale: 1*SCALE
}

export const PIG_IDLE_SPRITESHEET: SpritesheetConfig = {
    key: "pig-idle",
    path: "/assets/terrain/resources/pig/pig_idle.png",
    ...PIG_BASE_SPRITESHEET
}

export const PIG_RUN_SPRITESHEET: SpritesheetConfig = {
    key: "pig-run",
    path: "/assets/terrain/resources/pig/pig_run.png",
    ...PIG_BASE_SPRITESHEET
}
