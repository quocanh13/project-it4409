import { SpritesheetConfig } from "../../../types/configs"
import { CAVEBORN_SPRITESHEETS_ARRAY } from "./caveborn"
import { CAVE_SPRITESHEET } from "./cave"

export const ENEMIES_SPRITESHEETS: SpritesheetConfig[] = [
    ...CAVEBORN_SPRITESHEETS_ARRAY,
    CAVE_SPRITESHEET
]
