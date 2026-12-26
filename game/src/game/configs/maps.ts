import { MapConfig } from "../types/maps"

/** The most sheep and pigs together, trees and golds on a map: no more come while there are that many. */
export interface MostResources { animals: number, trees: number, golds: number }

/** The kinds of maps built by tools/mapgen (4 players): file name prefix, label, and how many there are of
 * 144x144 cells (`small`) and of 400x400 cells (`large`), and the most resources on one of each, by how much land it
 * has: somewhat more than any of them starts with. */
export const MAP_STYLES: { prefix: string, label: string, small: number, large: number, most: { small: MostResources, large: MostResources } }[] = [
    { prefix: "ngaunhien", label: "Đất liền", small: 8, large: 2,
        most: { small: { animals: 100, trees: 900, golds: 85 }, large: { animals: 250, trees: 6400, golds: 250 } } },
    { prefix: "songngoi", label: "Sông ngòi", small: 4, large: 1,
        most: { small: { animals: 95, trees: 700, golds: 85 }, large: { animals: 230, trees: 5600, golds: 240 } } },
    { prefix: "quandao", label: "Quần đảo", small: 4, large: 1,
        most: { small: { animals: 85, trees: 320, golds: 65 }, large: { animals: 160, trees: 2000, golds: 240 } } },
    { prefix: "biengiua", label: "Biển giữa", small: 4, large: 1,
        most: { small: { animals: 95, trees: 700, golds: 85 }, large: { animals: 230, trees: 5400, golds: 230 } } },
    { prefix: "daorieng", label: "Đảo riêng", small: 4, large: 1,
        most: { small: { animals: 85, trees: 320, golds: 60 }, large: { animals: 160, trees: 2100, golds: 250 } } },
    { prefix: "haiphe", label: "Hai bờ", small: 4, large: 1,
        most: { small: { animals: 95, trees: 700, golds: 85 }, large: { animals: 230, trees: 5200, golds: 220 } } }
]

/** The cells under a resource on a map (width, depth), and the rows above them that a tree of each variant still covers:
 * the same as GOLD_SIZE, TREE_SIZE and CROWN_ROWS of the generator (tools/mapgen/random_map.py). */
export const GOLD_CELLS = [[1, 1], [1, 1], [2, 1], [3, 2], [4, 4], [6, 5]] as const
export const TREE_CELLS = [2, 2] as const
export const TREE_CROWN_ROWS = [1, 2, 1, 0]

/** The teams of a map (the players of each): 2 against 2, west against east. */
export const MAP_TEAMS = [[1, 2], [3, 4]]

export const MAP_SIZES = [400, 144] as const
export type MapSize = typeof MAP_SIZES[number]

/** The maps of one size, of one style or of all of them. */
export function getMapNames(size: MapSize, prefix?: string): string[] {
    return MAP_STYLES.filter(style => prefix === undefined || style.prefix === prefix).flatMap(style =>
        Array.from({ length: size === 144 ? style.small : style.large },
            (_, i) => size === 144 ? `${style.prefix}${i + 1}` : `${style.prefix}${i + 1}_${size}`))
}

export const MAP_NAMES: string[] = MAP_SIZES.flatMap(size => getMapNames(size))

/** Size of a map by its name. */
export function getMapSize(name: string): MapSize {
    return name.endsWith("_400") ? 400 : 144
}

export function getMostResources(name: string): MostResources {
    const style = MAP_STYLES.find(({ prefix }) => name.startsWith(prefix))
    return style?.most[getMapSize(name) === 144 ? "small" : "large"] ?? { animals: 0, trees: 0, golds: 0 }
}

/** Value of ?map= for the old test field without a map. */
export const NO_MAP = "none"

function createMapConfig(key: string): MapConfig {
    return {
        key,
        path: `/assets/maps/${key}.json`,
        logicKey: `${key}-logic`,
        logicPath: `/assets/maps/${key}.logic.json`,
        terrainTilesetPrefix: "tilemap_"
    }
}

let selected: string | undefined

/** The map named by the "map" query parameter (for example ?map=songngoi1_400),
 * or the first large map. Null for ?map=none. */
/**
 * Which of the `count` resource layouts of the map this match plays: ?layout=N picks one (from 0), ?seed=S
 * picks layout S mod count, otherwise layout 0. Every player of one match has to play the same layout:
 * the host chooses a seed and sends it to the others.
 */
export function getLayoutIndex(count: number): number {
    const params = new URLSearchParams(window.location.search)
    const layout = Number.parseInt(params.get("layout") ?? "", 10)
    if (layout >= 0 && layout < count) return layout
    const seed = Number.parseInt(params.get("seed") ?? "", 10)
    if (Number.isFinite(seed)) return ((seed % count) + count) % count
    return 0
}

export function getSelectedMap(): MapConfig | null {
    if (!selected) {
        const large = getMapNames(400)
        const name = new URLSearchParams(window.location.search).get("map")
        selected = name !== null && (name === NO_MAP || MAP_NAMES.includes(name)) ? name
            : large[0]
    }
    return selected === NO_MAP ? null : createMapConfig(selected)
}

/** Map files live in /assets/maps/, and tileset images are stored relative to that folder. */
export const MAPS_BASE_URL = "/assets/maps/"

/** Depths used by the map, all below the entities (see DEPTH), except the clouds. */
export const MAP_DEPTH = {
    WATER: -10,
    /** Tile layers and the water decorations take FIRST_LAYER, FIRST_LAYER + 1, ... in map order. */
    FIRST_LAYER: -9,
    /** Land objects are sorted by their y inside [OBJECTS_MIN, OBJECTS_MAX]. */
    OBJECTS_MIN: 10,
    OBJECTS_MAX: 30,
    CLOUDS: 900
}

/** Object layers of the map, by role. */
export const MAP_OBJECT_LAYERS = {
    /** Drawn in map order, between the tile layers. */
    FLAT: ["water_decor"],
    /** So are the layers whose name ends like this: the shadows under the plateaus. */
    SHADOW_SUFFIX: "_shadow",
    /** Drawn above the terrain, sorted by y. */
    SORTED: ["resources", "decor"],
    /** Drawn above everything. */
    SKY: ["clouds"]
}
