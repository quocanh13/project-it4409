import { SCALE } from "../../../game"
import { SpritesheetConfig } from "../../../../types/configs"

export type SpearGoblinVariant = "NORMAL" | "PIG_RIDER"

export const SPEAR_GOBLIN_ACTION = ["IDLE", "RUN", "ATTACK_FAST", "ATTACK_STRONG"] as const
export type SpearGoblinAction = typeof SPEAR_GOBLIN_ACTION[number]

export const PIG_RIDER_SPEAR_GOBLIN_ACTION = ["IDLE", "RUN", "ATTACK"] as const
export type PigRiderSpearGoblinAction = typeof PIG_RIDER_SPEAR_GOBLIN_ACTION[number]

const SPEAR_GOBLIN_BASE_SPRITESHEET = {
    spriteSize: {
        frameHeight: 256,
        frameWidth: 256
    },
    size: {
        height: 95,
        width: 95
    },
    scale: 1*SCALE
}

const SPEAR_GOBLIN_FILE_NAMES: Record<SpearGoblinAction, string> = {
    IDLE: "idle",
    RUN: "run",
    ATTACK_FAST: "attack_fast",
    ATTACK_STRONG: "attack_strong"
}

export const SPEAR_GOBLIN_SPRITESHEETS = Object.fromEntries(
    SPEAR_GOBLIN_ACTION.map(action => [
        action,
        {
            key: `spear-goblin-${action.toLowerCase()}`,
            path: `/assets/enemy/enemies/goblin raiders/spear goblin/spear_goblin_${SPEAR_GOBLIN_FILE_NAMES[action]}.png`,
            ...SPEAR_GOBLIN_BASE_SPRITESHEET
        }
    ])
) as Record<SpearGoblinAction, SpritesheetConfig>

const PIG_RIDER_FILE_NAMES: Record<PigRiderSpearGoblinAction, string> = {
    IDLE: "idle",
    RUN: "run",
    ATTACK: "attack"
}

export const PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS = Object.fromEntries(
    PIG_RIDER_SPEAR_GOBLIN_ACTION.map(action => [
        action,
        {
            key: `pig-rider-spear-goblin-${action.toLowerCase()}`,
            path: `/assets/enemy/enemies/goblin raiders/pig rider spear goblin/pig_rider_${PIG_RIDER_FILE_NAMES[action]}.png`,
            ...SPEAR_GOBLIN_BASE_SPRITESHEET
        }
    ])
) as Record<PigRiderSpearGoblinAction, SpritesheetConfig>
