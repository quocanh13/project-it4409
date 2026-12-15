import { SCALE } from "../../game"
import { SpritesheetConfig } from "../../../types/configs"

export const GNOLL_BONE_SPRITESHEET: SpritesheetConfig = {
    key: "gnoll-bone",
    path: "/assets/enemy/enemies/gnoll/gnoll_bone.png",
    scale: 1*SCALE,
    size: {
        width: 47,
        height: 47
    },
    spriteSize: {
        frameHeight: 64,
        frameWidth: 64
    }
}
