import { SpritesheetConfig } from "../../../types/configs";

export const SMALL_BAR_BASE_SPRITESHEETS: SpritesheetConfig = {
    key: "small-bar-base",
    path: "/assets/ui elements/ui elements/bars/smallbar_base.png",
    size : {
        width: 64,
        height: 64
    },
    spriteSize: {
        frameHeight: 64,
        frameWidth: 64
    },
    scale: 0.5
}

export const SMALL_BAR_FILL_SPRITESHEETS: SpritesheetConfig = {
    key: "small-bar-fill",
    path: "/assets/ui elements/ui elements/bars/smallbar_fill.png",
    size : {
        width: 64,
        height: 64
    },
    spriteSize: {
        frameHeight: 64,
        frameWidth: 64
    },
    scale: 0.5
}

export const SIDE_DISTANCE = 8