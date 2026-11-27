import { SCALE } from "../game"
import { SpritesheetConfig } from "../../types/configs"
import { BuildingColor, BuildingType, BUILDING_COLOR, BUILDING_TYPE } from "../../types/buildings"

export const BUILDING_SCALE = SCALE * 1.5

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

function getSpritesheet(
    color: BuildingColor,
    type: BuildingType
){
    const spriteSize = BUILDING_SPRITE_SIZE[type]
    const size = BUILDING_SIZE[type]
    const spritesheet: SpritesheetConfig = {
        key: `${color.toLowerCase()}-${type.toLowerCase()}`,
        path: `/assets/buildings/${color.toLowerCase()} buildings/${type.toLowerCase()}.png`,
        scale: BUILDING_SCALE,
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
    scale: BUILDING_SCALE
}

export const GOBLIN_HUT_SPRITESHEET: SpritesheetConfig = {
    key: "goblin-hut",
    path: "/assets/enemy/enemies/goblin raiders/goblin hut/goblin_hut.png",
    spriteSize: {
        frameHeight: 256,
        frameWidth: 192
    },
    size: {
        height: 150,
        width: 150
    },
    scale: BUILDING_SCALE
}

export const WOODEN_FENCE_SPRITESHEET: SpritesheetConfig = {
    key: "wooden-fence",
    path: "/assets/enemy/enemies/goblin raiders/wooden fence/wooden_fence_64x64_tile.png",
    spriteSize: {
        frameHeight: 64,
        frameWidth: 64
    },
    size: {
        height: 64,
        width: 64
    },
    scale: 1*SCALE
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
    scale: BUILDING_SCALE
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
    scale: BUILDING_SCALE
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
    scale: BUILDING_SCALE
}
