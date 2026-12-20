import { BuildingProperty, BuildingType } from "../types/buildings"
import {
    BUILDING_SCALES,
    BUILDING_SIZE,
    CAVE_SPRITESHEET,
    FISH_HUT_SPRITESHEET,
    GOBLIN_HUT_SPRITESHEET,
    PIRATE_TOWER_GROUND_SPRITESHEET,
    WOODEN_FENCE_SPRITESHEET
} from "./spritesheets/buildings"
import {
    ARCHERY_PROPERTIES,
    BARRACKS_PROPERTIES,
    CASTLE_PROPERTIES,
    CAVE_PROPERTIES,
    FISH_HUT_PROPERTIES,
    GOBLIN_HUT_PROPERTIES,
    HOUSE1_PROPERTIES,
    MONASTERY_PROPERTIES,
    PIRATE_TOWER_PROPERTIES,
    TOWER_PROPERTIES,
    WOODEN_FENCE_PROPERTIES
} from "./properties/building"

/** The buildings the player can place from the build menu, in the order they are shown. */
export const PLACEABLE_BUILDING_TYPES = [
    "ARCHERY",
    "BARRACKS",
    "CASTLE",
    "HOUSE1",
    "MONASTERY",
    "TOWER",
    "GOBLIN_HUT",
    "CAVE",
    "FISH_HUT",
    "PIRATE_TOWER",
    "WOODEN_FENCE"
] as const
export type PlaceableBuildingType = typeof PLACEABLE_BUILDING_TYPES[number]

/** The ground a building takes up, as shares of its sprite width and height. This is the same
 * footprint GameMap uses to walk around and place on top of a building. */
export const BUILDING_GROUND_FOOTPRINT = { width: 0.9, height: 0.45 }

export interface PlaceableBuildingConfig {
    /** Name shown in the build menu. */
    label: string
    properties: BuildingProperty
    /** Size of the sprite in the world (px), the same as the building's getWidth() and getHeight(). */
    size: { width: number, height: number }
}

const sizeOf = (type: BuildingType) => ({
    width: BUILDING_SIZE[type].width * BUILDING_SCALES[type],
    height: BUILDING_SIZE[type].height * BUILDING_SCALES[type]
})
const sheetSize = (sheet: { size: { width: number, height: number }, scale: number }) => ({
    width: sheet.size.width * sheet.scale,
    height: sheet.size.height * sheet.scale
})

export const PLACEABLE_BUILDINGS: Record<PlaceableBuildingType, PlaceableBuildingConfig> = {
    ARCHERY: { label: "Trại cung", properties: ARCHERY_PROPERTIES, size: sizeOf("ARCHERY") },
    BARRACKS: { label: "Doanh trại", properties: BARRACKS_PROPERTIES, size: sizeOf("BARRACKS") },
    CASTLE: { label: "Lâu đài", properties: CASTLE_PROPERTIES, size: sizeOf("CASTLE") },
    HOUSE1: { label: "Nhà dân", properties: HOUSE1_PROPERTIES, size: sizeOf("HOUSE1") },
    MONASTERY: { label: "Tu viện", properties: MONASTERY_PROPERTIES, size: sizeOf("MONASTERY") },
    TOWER: { label: "Tháp canh", properties: TOWER_PROPERTIES, size: sizeOf("TOWER") },
    GOBLIN_HUT: { label: "Lều Goblin", properties: GOBLIN_HUT_PROPERTIES, size: sheetSize(GOBLIN_HUT_SPRITESHEET) },
    CAVE: { label: "Hang quái", properties: CAVE_PROPERTIES, size: sheetSize(CAVE_SPRITESHEET) },
    FISH_HUT: { label: "Lều cá", properties: FISH_HUT_PROPERTIES, size: sheetSize(FISH_HUT_SPRITESHEET) },
    PIRATE_TOWER: { label: "Tháp hải tặc", properties: PIRATE_TOWER_PROPERTIES, size: sheetSize(PIRATE_TOWER_GROUND_SPRITESHEET) },
    WOODEN_FENCE: { label: "Hàng rào", properties: WOODEN_FENCE_PROPERTIES, size: sheetSize(WOODEN_FENCE_SPRITESHEET) }
}
