import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export const PADDLE_SHARK_ACTION = ["IDLE", "RUN", "ATTACK", "ROW"] as const
export type PaddleSharkAction = typeof PADDLE_SHARK_ACTION[number]

const PADDLE_SHARK_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 82,
        width: 86
    },
    scale: 1*SCALE
}

export const PADDLE_SHARK_SPRITESHEETS = Object.fromEntries(
    PADDLE_SHARK_ACTION.map(action => [
        action,
        {
            key: `paddle-shark-${action.toLowerCase()}`,
            path: `/assets/enemy/enemies/pirate fish/paddle shark/paddle_shark_${action.toLowerCase()}.png`,
            ...PADDLE_SHARK_BASE_SPRITESHEET
        }
    ])
) as Record<PaddleSharkAction, SpritesheetConfig>
