import { AnimationConfig } from "../../../types/configs"
import { GNOLL_BONE_ANIMATION } from "./gnoll_bone"
import { BOMB_FUSELIT_ANIMATION, BOMB_SPINNING_ANIMATION } from "./bomb"
import { HEX_SHAMAN_PROJECTILE_ANIMATION } from "./hex_shaman_projectile"
import { HEX_SHAMAN_PROJECTILE_EXPLOSION_ANIMATION } from "./hex_shaman_projectile_explosion"

export const PROJECTILES_ANIMATIONS: AnimationConfig[] = [
    GNOLL_BONE_ANIMATION,
    BOMB_SPINNING_ANIMATION,
    BOMB_FUSELIT_ANIMATION,
    HEX_SHAMAN_PROJECTILE_ANIMATION,
    HEX_SHAMAN_PROJECTILE_EXPLOSION_ANIMATION
]
