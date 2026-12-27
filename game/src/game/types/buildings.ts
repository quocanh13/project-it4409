import { UnitType } from "./units"

export const BUILDING_COLOR = ["BLUE", "BLACK", "PURPLE", "YELLOW", "RED"] as const
export type BuildingColor = typeof BUILDING_COLOR[number]

export const BUILDING_TYPE = [
    "ARCHERY",
    "BARRACKS",
    "CASTLE",
    "HOUSE1",
    "HOUSE2",
    "HOUSE3",
    "MONASTERY",
    "TOWER"
] as const
export type BuildingType = typeof BUILDING_TYPE[number]

export interface BuildingProperty {
    MAX_HP: number,
    CAPACITY: number,
    CAN_SPAWN: UnitType[],
    MEAT: number,
    GOLD: number,
    WOOD: number,
    /** Seconds until it is finished. */
    BUILD_TIME: number,
    /** How many units it takes orders for at a time, the one in training included. */
    QUEUE_LIMIT: number
}

export interface OnRangedBuildingPostion{
    position: number,
    x: number,
    y: number,
    depth: number
}