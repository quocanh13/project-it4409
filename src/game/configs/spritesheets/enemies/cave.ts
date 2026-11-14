import { BUILDING_SCALE } from "../buildings"
import { SpritesheetConfig } from "../../../types/configs"

export const CAVE_SPRITESHEET: SpritesheetConfig = {
    key: "cave-idle",
    path: "/assets/enemy/enemies/caveborn/cave/cave_idle.png",
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 123,
        width: 154
    },
    scale: BUILDING_SCALE
}
