import { SCALE } from "../../game"
import { SpritesheetConfig } from "../../../types/configs"

export const HEX_SHAMAN_PROJECTILE_SPRITESHEET: SpritesheetConfig = {
    key: "hex-shaman-projectile",
    path: "/assets/enemy/enemies/goblin raiders/projectile hex shaman/hex_shaman_projectile.png",
    scale: 2.5*SCALE,
    size: {
        width: 40,
        height: 40
    },
    spriteSize: {
        frameHeight: 128,
        frameWidth: 128
    }
}
