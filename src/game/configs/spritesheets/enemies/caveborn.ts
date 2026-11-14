import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"
import { CAVEBORN_UNIT_TYPE, CavebornAction, CavebornUnitType } from "../../../types/enemies"

export const CAVEBORN_ACTIONS: Record<CavebornUnitType, readonly CavebornAction[]> = {
    BEAR: ["IDLE", "RUN", "ATTACK"],
    LIZARD: ["IDLE", "RUN", "ATTACK", "HIT"],
    SNAKE: ["IDLE", "RUN", "ATTACK"],
    SPIDER: ["IDLE", "RUN", "ATTACK"],
    TURTLE: ["IDLE", "RUN", "ATTACK", "GUARD_IN", "GUARD_OUT"]
}

const CAVEBORN_FRAME_SIZE: Record<CavebornUnitType, number> = {
    BEAR: 256,
    LIZARD: 192,
    SNAKE: 192,
    SPIDER: 192,
    TURTLE: 320
}

const CAVEBORN_BODY_SIZE: Record<CavebornUnitType, { width: number, height: number }> = {
    BEAR: { width: 119, height: 92 },
    LIZARD: { width: 81, height: 127 },
    SNAKE: { width: 112, height: 58 },
    SPIDER: { width: 92, height: 85 },
    TURTLE: { width: 148, height: 91 }
}

const ACTION_FILE_NAME: Record<CavebornAction, string> = {
    IDLE: "idle",
    RUN: "run",
    ATTACK: "attack",
    HIT: "hit",
    GUARD_IN: "guard_in",
    GUARD_OUT: "guard_out"
}

// Turtle names its run animation "walk".
const ACTION_FILE_NAME_OVERRIDE: Partial<Record<CavebornUnitType, Partial<Record<CavebornAction, string>>>> = {
    TURTLE: { RUN: "walk" }
}

function getFileName(type: CavebornUnitType, action: CavebornAction): string {
    return ACTION_FILE_NAME_OVERRIDE[type]?.[action] ?? ACTION_FILE_NAME[action]
}

function getSpritesheet(type: CavebornUnitType, action: CavebornAction): SpritesheetConfig {
    const frameSize = CAVEBORN_FRAME_SIZE[type]
    const fileName = getFileName(type, action)
    return {
        key: `${type.toLowerCase()}-${fileName.replace("_", "-")}`,
        path: `/assets/enemy/enemies/caveborn/${type.toLowerCase()}/${type.toLowerCase()}_${fileName}.png`,
        spriteSize: {
            frameHeight: frameSize,
            frameWidth: frameSize
        },
        size: CAVEBORN_BODY_SIZE[type],
        scale: 1*SCALE
    }
}

export const CAVEBORN_SPRITESHEETS = Object.fromEntries(
    CAVEBORN_UNIT_TYPE.map(type => [
        type,
        Object.fromEntries(
            CAVEBORN_ACTIONS[type].map(action => [
                action,
                getSpritesheet(type, action)
            ])
        )
    ])
) as Record<CavebornUnitType, Record<CavebornAction, SpritesheetConfig>>

export const CAVEBORN_SPRITESHEETS_ARRAY: SpritesheetConfig[] =
    CAVEBORN_UNIT_TYPE.flatMap(type => Object.values(CAVEBORN_SPRITESHEETS[type]))

export const CAVEBORN_SPRITESHEETS_BY_KEY: Record<string, SpritesheetConfig> = Object.fromEntries(
    CAVEBORN_SPRITESHEETS_ARRAY.map(spritesheet => [spritesheet.key, spritesheet])
)
