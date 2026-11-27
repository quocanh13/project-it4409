import { MapConfig } from "../types/maps"

function createMapConfig(key: string): MapConfig {
    return {
        key,
        path: `/assets/maps/${key}.json`,
        logicKey: `${key}-logic`,
        logicPath: `/assets/maps/${key}.logic.json`,
        terrainTilesetPrefix: "tilemap_"
    }
}

/** Maps built by tools/mapgen. highlands is 60x40 cells, the others are 250x250. */
export const MAPS = {
    highlands: createMapConfig("highlands"),
    archipelago: createMapConfig("archipelago"),
    valley: createMapConfig("valley"),
    citadel: createMapConfig("citadel"),
    canyon: createMapConfig("canyon"),
    delta: createMapConfig("delta"),
    fjords: createMapConfig("fjords"),
    /** 4 players, 4 height levels: a mountain in the middle that rises 3 steps to a summit. */
    kingdoms: createMapConfig("kingdoms")
}
export type MapName = keyof typeof MAPS

export const DEFAULT_MAP: MapName = "kingdoms"
export const HIGHLANDS_MAP: MapConfig = MAPS.highlands

/** Tiled resource names backed by interactive game entities. */
export function isHarvestableMapResource(type: string): boolean {
    return type === 'sheep' || /^(tree[1-4]|gold_stone[1-6])$/.test(type)
}

/** The map named by the "map" query parameter (for example ?map=citadel), or the default map. */
export function getSelectedMap(): MapConfig {
    const name = new URLSearchParams(window.location.search).get("map")
    return name !== null && name in MAPS ? MAPS[name as MapName] : MAPS[DEFAULT_MAP]
}

/** Map files live in /assets/maps/, and tileset images are stored relative to that folder. */
export const MAPS_BASE_URL = "/assets/maps/"

/** Depths used by the map. Buildings are 40, units 50 and resources 80 (see the entity classes). */
export const MAP_DEPTH = {
    WATER: -10,
    /** Tile layers and the water decorations take FIRST_LAYER, FIRST_LAYER + 1, ... in map order. */
    FIRST_LAYER: 1,
    /** Land objects are sorted by their y inside [OBJECTS_MIN, OBJECTS_MAX]. */
    OBJECTS_MIN: 10,
    OBJECTS_MAX: 30,
    CLOUDS: 900
}

/** Object layers of the map, by role. */
export const MAP_OBJECT_LAYERS = {
    /** Drawn in map order, between the tile layers. */
    FLAT: ["water_decor"],
    /** Drawn above the terrain, sorted by y. */
    SORTED: ["resources", "decor"],
    /** Drawn above everything. */
    SKY: ["clouds"]
}
