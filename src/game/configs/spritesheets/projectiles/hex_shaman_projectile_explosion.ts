import { SCALE } from "../../game"
import { SpritesheetConfig } from "../../../types/configs"

export const HEX_SHAMAN_PROJECTILE_EXPLOSION_SPRITESHEET: SpritesheetConfig = {
    key: "hex-shaman-projectile-explosion",
    path: "/assets/enemy/enemies/goblin raiders/projectile hex shaman/hex_shaman_explosion.png",
    scale: 3*SCALE,
    size: {
        width: 100,
        height: 100
    },
    spriteSize: {
        frameHeight: 128,
        frameWidth: 128
    }
}
