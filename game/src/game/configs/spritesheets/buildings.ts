import { SCALE } from "../game"
import { SpritesheetConfig } from "../../types/configs"
import { BuildingColor, BuildingType, BUILDING_COLOR, BUILDING_TYPE } from "../../types/buildings"

export const BUILDING_SIZE: Record<BuildingType, {width: number, height: number}> = {
    ARCHERY: {width: 192, height: 200},
    BARRACKS: {width: 192, height: 220},
    CASTLE: {width: 320, height: 220},
    HOUSE1: {width: 128, height: 170},
    HOUSE2: {width: 128, height: 170},
    HOUSE3: {width: 128, height: 170},
    MONASTERY: {width: 192, height: 280},
    TOWER: {width: 128, height: 192}
}

export const BUILDING_SCALES: Record<BuildingType, number> = {
    ARCHERY: SCALE * 1.5,
    BARRACKS: SCALE * 1.5,
    CASTLE: SCALE * 2.5,
    HOUSE1: SCALE * 1.5,
    HOUSE2: SCALE * 1.5,
    HOUSE3: SCALE * 1.5,
    MONASTERY: SCALE * 1.5,
    TOWER: SCALE * 1.75
}

export const BUILDING_SPRITE_SIZE: Record<BuildingType, {width: number, height: number}> = {
    ARCHERY: {width: 192, height: 256},
    BARRACKS: {width: 192, height: 256},
    CASTLE: {width: 320, height: 256},
    HOUSE1: {width: 128, height: 192},
    HOUSE2: {width: 128, height: 192},
    HOUSE3: {width: 128, height: 192},
    MONASTERY: {width: 192, height: 320},
    TOWER: {width: 128, height: 256}
}

const KNIGHT_BUILDINGS = "/assets/factions/knights/buildings/"
/** What a building looks like while it is being built. */
export const CONSTRUCTION_SPRITES = {
    CASTLE: { key: "castle-construction", path: KNIGHT_BUILDINGS + "castle/castle_construction.png" },
    TOWER: { key: "tower-construction", path: KNIGHT_BUILDINGS + "tower/tower_construction.png" },
    HOUSE: { key: "house-construction", path: KNIGHT_BUILDINGS + "house/house_construction.png" }
} as const
export type ConstructionSprite = keyof typeof CONSTRUCTION_SPRITES

function getSpritesheet(
    color: BuildingColor,
    type: BuildingType
){
    const spriteSize = BUILDING_SPRITE_SIZE[type]
    const size = BUILDING_SIZE[type]
    const spritesheet: SpritesheetConfig = {
        key: `${color.toLowerCase()}-${type.toLowerCase()}`,
        path: `/assets/buildings/${color.toLowerCase()} buildings/${type.toLowerCase()}.png`,
        scale: BUILDING_SCALES[type],
        size,
        spriteSize : {
            frameHeight: spriteSize.height,
            frameWidth: spriteSize.width
        }
    }
    return spritesheet
}

function getColoredSpritesheet(color: BuildingColor){
    return Object.fromEntries(
        BUILDING_TYPE.map(type => [
            type,
            getSpritesheet(color, type)
        ])
    ) as Record<BuildingType, SpritesheetConfig>;
}

export const BUILDINGS_SPRITESHEETS = Object.fromEntries(
    BUILDING_COLOR.map(color => [
        color,
        getColoredSpritesheet(color)
    ])
) as Record<BuildingColor, Record<BuildingType, SpritesheetConfig>>;

// Cave is a neutral (color-less) building, so it is not part of the
// color-keyed BUILDINGS_SPRITESHEETS record.
export const CAVE_SPRITESHEET: SpritesheetConfig = {
    key: "cave-idle",
    path: "/assets/enemy/enemies/caveborn/cave/cave_idle.png",
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 123,
        width: 154
    },
    scale: SCALE * 1.5
}

export const GOBLIN_HUT_SPRITESHEET: SpritesheetConfig = {
    key: "goblin-hut",
    path: "/assets/enemy/enemies/goblin raiders/goblin hut/goblin_hut.png",
    spriteSize: {
        frameHeight: 256,
        frameWidth: 192
    },
    size: {
        height: 240,
        width: 150
    },
    scale: SCALE * 1.5
}

export const FISH_HUT_SPRITESHEET: SpritesheetConfig = {
    key: "fish-hut",
    path: "/assets/enemy/enemies/pirate fish/fish hut/fish_hut.png",
    spriteSize: {
        frameHeight: 192,
        frameWidth: 192
    },
    size: {
        height: 120,
        width: 120
    },
    scale: SCALE * 1.5
}

export const PIRATE_TOWER_GROUND_SPRITESHEET: SpritesheetConfig = {
    key: "pirate-tower-ground",
    path: "/assets/enemy/enemies/pirate fish/pirate tower/pirate_tower_ground.png",
    spriteSize: {
        frameHeight: 192,
        frameWidth: 128
    },
    size: {
        height: 160,
        width: 110
    },
    scale: SCALE * 1.5
}

export const PIRATE_TOWER_WATER_SPRITESHEET: SpritesheetConfig = {
    key: "pirate-tower-water",
    path: "/assets/enemy/enemies/pirate fish/pirate tower/pirate_tower_water.png",
    spriteSize: {
        frameHeight: 192,
        frameWidth: 128
    },
    size: {
        height: 160,
        width: 110
    },
    scale: SCALE * 1.5
}
