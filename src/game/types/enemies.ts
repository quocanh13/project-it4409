export const CAVEBORN_UNIT_TYPE = [
    "BEAR",
    "LIZARD",
    "SNAKE",
    "SPIDER",
    "TURTLE"
] as const
export type CavebornUnitType = typeof CAVEBORN_UNIT_TYPE[number]

export const CAVEBORN_ACTION = [
    "IDLE",
    "RUN",
    "ATTACK",
    "HIT",
    "GUARD_IN",
    "GUARD_OUT"
] as const
export type CavebornAction = typeof CAVEBORN_ACTION[number]
