import { AnimationConfig } from "../../../types/configs"
import { STUMP_ANIMATIONS, TREE_ANIMATIONS } from "./tree"
import { SHEEP_ANIMATIONS } from "./sheep"

// Key by animation key instead of action name: TREE and SHEEP share
// action names (e.g. IDLE) and a plain spread would overwrite one of them.
export const RESOURCES_ANIMATIONS: Record<string, AnimationConfig> = Object.fromEntries(
    [
        ...TREE_ANIMATIONS,
        ...STUMP_ANIMATIONS,
        ...Object.values(SHEEP_ANIMATIONS)
    ].map(animation => [animation.key, animation])
)
