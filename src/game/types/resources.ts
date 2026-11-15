export const RESOURCE_TYPE = [
    "TREE",
    "SHEEP",
    "GOLD"
] as const
export type ResourceType = typeof RESOURCE_TYPE[number]

export const SHEEP_TYPES = ["IDLE", "MOVE", "GRASS"] as const
export type SheepType = typeof SHEEP_TYPES[number]
