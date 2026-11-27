import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const TORCH_GOBLIN_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type TorchGoblinAction = typeof TORCH_GOBLIN_ACTION[number]

const TORCH_GOBLIN_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 82,
        width: 82
    },
    scale: 1*SCALE
}

export const TORCH_GOBLIN_SPRITESHEETS = Object.fromEntries(
    TORCH_GOBLIN_ACTION.map(action => [
        action,
        {
            key: `torch-goblin-${action.toLowerCase()}`,
            path: `/assets/enemy/enemies/goblin raiders/torch goblin/torch_goblin_${action.toLowerCase()}.png`,
            ...TORCH_GOBLIN_BASE_SPRITESHEET
        }
    ])
) as Record<TorchGoblinAction, SpritesheetConfig>
