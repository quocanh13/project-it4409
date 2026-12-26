import { SpritesheetConfig } from "../../../types/configs"
import { TREE_SPRITESHEETS } from "./tree"
import {
    SHEEP_IDLE_SPRITESHEET,
    SHEEP_MOVE_SPRITESHEET,
    SHEEP_GRASS_SPRITESHEET
} from "./sheep"
import { PIG_IDLE_SPRITESHEET, PIG_RUN_SPRITESHEET } from "./pig"
import { GOLD_STONE_SPRITESHEETS } from "./gold_stone"

export const RESOURCES_SPRITESHEETS: SpritesheetConfig[] = [
    ...TREE_SPRITESHEETS,
    SHEEP_IDLE_SPRITESHEET,
    SHEEP_MOVE_SPRITESHEET,
    SHEEP_GRASS_SPRITESHEET,
    PIG_IDLE_SPRITESHEET,
    PIG_RUN_SPRITESHEET,
    ...GOLD_STONE_SPRITESHEETS
]
