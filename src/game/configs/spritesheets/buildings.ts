import { SCALE } from "../../constants/game"
import { SpritesheetConfig } from "../../types/configs"
import { BuildingColor, BuildingType, BUILDING_COLOR, BUILDING_TYPE } from "../../types/buildings"

export const BUILDING_SCALE = SCALE * 1.5

export const BUILDING_SIZE: Record<BuildingType, {width: number, height: number}> = {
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
    const size = BUILDING_SIZE[type]
    const spritesheet: SpritesheetConfig = {
        key: `${color.toLowerCase()}-${type.toLowerCase()}`,
        path: `/assets/buildings/${color.toLowerCase()} buildings/${type.toLowerCase()}.png`,
        scale: BUILDING_SCALE,
        size,
        spriteSize : {
            frameHeight: size.height,
            frameWidth: size.width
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
