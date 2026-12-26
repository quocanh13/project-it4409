import { SCALE } from "../../game"
import { SpritesheetConfig } from "../../../types/configs"

export const TREE_SPRITESHEETS: SpritesheetConfig[] = [
    {
        key: "tree-1",
        path: "/assets/terrain/resources/wood/trees/tree1.png",
        spriteSize: {
            frameHeight: 256,
            frameWidth: 192
        },
        size: {
            height: 190,
            width: 121
        },
        scale: 1*SCALE
    },
    {
        key: "tree-2",
        path: "/assets/terrain/resources/wood/trees/tree2.png",
        spriteSize: {
            frameHeight: 256,
            frameWidth: 192
        },
        size: {
            height: 244,
            width: 108
        },
        scale: 1*SCALE
    },
    {
        key: "tree-3",
        path: "/assets/terrain/resources/wood/trees/tree3.png",
        spriteSize: {
            frameHeight: 192,
            frameWidth: 192
        },
        size: {
            height: 147,
            width: 93
        },
        scale: 1*SCALE
    },
    {
        key: "tree-4",
        path: "/assets/terrain/resources/wood/trees/tree4.png",
        spriteSize: {
            frameHeight: 192,
            frameWidth: 192
        },
        size: {
            height: 122,
            width: 81
        },
        scale: 1*SCALE
    }
]
