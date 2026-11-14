export const RESOURCE_TYPE = [
    "TREE"
] as const
export type ResourceType = typeof RESOURCE_TYPE[number]

export const TREE_TYPES = ["IDLE", "VIBRIANT", "STUMP"] as const
export type TreeType = typeof TREE_TYPES[number]
