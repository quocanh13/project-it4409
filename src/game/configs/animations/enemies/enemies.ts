import { AnimationConfig } from "../../../types/configs"
import { CAVEBORN_ANIMATIONS_ARRAY } from "./caveborn"
import { CAVE_ANIMATION } from "./cave"

export const ENEMIES_ANIMATIONS: AnimationConfig[] = [
    ...CAVEBORN_ANIMATIONS_ARRAY,
    CAVE_ANIMATION
]
