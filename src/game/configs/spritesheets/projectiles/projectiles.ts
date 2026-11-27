import { SpritesheetConfig } from "../../../types/configs";
import { ARCHER_ARROW_SPRITESHEET } from "./archer_arrow";
import { GNOLL_BONE_SPRITESHEET } from "./gnoll_bone";
import { HARPOON_SPRITESHEET } from "./harpoon";
import { BOMB_FUSELIT_SPRITESHEET, BOMB_SPINNING_SPRITESHEET } from "./bomb";

export const PROJECTILES_SPRITESHEETS: Record<string, SpritesheetConfig> = {
    ARCHER_ARROW: ARCHER_ARROW_SPRITESHEET,
    GNOLL_BONE: GNOLL_BONE_SPRITESHEET,
    HARPOON: HARPOON_SPRITESHEET,
    BOMB_SPINNING: BOMB_SPINNING_SPRITESHEET,
    BOMB_FUSELIT: BOMB_FUSELIT_SPRITESHEET
};
