import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"

export const TREE_SPRITESHEET: SpritesheetConfig = {
    key: "tree",
    path: "/assets/resources/trees/tree.png",
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 174,
        width: 111
    },
    scale: 1*SCALE
}

export const TREE_STUMP_SIZE = {
    height: 30,
    width: 36
}
