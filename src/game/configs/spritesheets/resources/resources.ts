import { SpritesheetConfig } from "../../../types/configs"
import { STUMP_SPRITESHEETS, TREE_SPRITESHEETS } from "./tree"
import {
    SHEEP_IDLE_SPRITESHEET,
    SHEEP_MOVE_SPRITESHEET,
    SHEEP_GRASS_SPRITESHEET
} from "./sheep"

export const RESOURCES_SPRITESHEETS: SpritesheetConfig[] = [
    ...TREE_SPRITESHEETS,
    ...STUMP_SPRITESHEETS,
    SHEEP_IDLE_SPRITESHEET,
    SHEEP_MOVE_SPRITESHEET,
    SHEEP_GRASS_SPRITESHEET
]
