export const RESOURCE_TYPE = [
    "TREE",
    "SHEEP",
    "PIG",
    "GOLD"
] as const
export type ResourceType = typeof RESOURCE_TYPE[number]

export const SHEEP_TYPES = ["IDLE", "MOVE", "GRASS"] as const
export type SheepType = typeof SHEEP_TYPES[number]

export const PIG_TYPES = ["IDLE", "MOVE"] as const
export type PigType = typeof PIG_TYPES[number]
