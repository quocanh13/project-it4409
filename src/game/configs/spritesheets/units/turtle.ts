import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"

export const TURTLE_ACTION = ["IDLE", "RUN", "ATTACK", "GUARD_IN", "GUARD_OUT"] as const
export type TurtleAction = typeof TURTLE_ACTION[number]

const TURTLE_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 320,
        frameWidth: 320
    },
    size: {
        height: 91,
        width: 148
    },
    scale: 1*SCALE
}

// Turtle names its run animation "walk".
const TURTLE_FILE_NAME: Record<TurtleAction, string> = {
    IDLE: "idle",
    RUN: "walk",
    ATTACK: "attack",
    GUARD_IN: "guard_in",
    GUARD_OUT: "guard_out"
}

function getSpritesheet(action: TurtleAction): SpritesheetConfig {
    const fileName = TURTLE_FILE_NAME[action]
    return {
        key: `turtle-${fileName.replace("_", "-")}`,
        path: `/assets/enemy/enemies/caveborn/turtle/turtle_${fileName}.png`,
        ...TURTLE_BASE_SPRITESHEET
    }
}

export const TURTLE_SPRITESHEETS = Object.fromEntries(
    TURTLE_ACTION.map(action => [
        action,
        getSpritesheet(action)
    ])
) as Record<TurtleAction, SpritesheetConfig>
