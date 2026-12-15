import { AnimationConfig } from "../../../types/configs"
import { STUMP_ANIMATIONS, TREE_ANIMATIONS } from "./tree"
import { SHEEP_ANIMATIONS } from "./sheep"
import { PIG_ANIMATIONS } from "./pig"
import { GOLD_STONE_ANIMATIONS } from "./gold_stone"

// Key by animation key instead of action name: TREE and SHEEP share
// action names (e.g. IDLE) and a plain spread would overwrite one of them.
export const RESOURCES_ANIMATIONS: Record<string, AnimationConfig> = Object.fromEntries(
    [
        ...TREE_ANIMATIONS,
        ...STUMP_ANIMATIONS,
        ...Object.values(SHEEP_ANIMATIONS),
        ...Object.values(PIG_ANIMATIONS),
        ...GOLD_STONE_ANIMATIONS
    ].map(animation => [animation.key, animation])
)
