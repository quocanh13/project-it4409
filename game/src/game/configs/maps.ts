import { MapConfig } from "../types/maps"

/** The kinds of maps built by tools/mapgen (4 players): file name prefix, label, and how many there are of
 * 144x144 cells and of 400x400 cells. `animals`: the most sheep and pigs together on a small and a large one, by how
 * much land it has (a match starts with 78 and 123). */
export const MAP_STYLES = [
    { prefix: "ngaunhien", label: "Đất liền", small: 8, large: 2, animals: { small: 100, large: 250 } },
    { prefix: "songngoi", label: "Sông ngòi", small: 4, large: 1, animals: { small: 95, large: 230 } },
    { prefix: "quandao", label: "Quần đảo", small: 4, large: 1, animals: { small: 85, large: 160 } },
    { prefix: "biengiua", label: "Biển giữa", small: 4, large: 1, animals: { small: 95, large: 230 } },
    { prefix: "daorieng", label: "Đảo riêng", small: 4, large: 1, animals: { small: 85, large: 160 } },
    { prefix: "haiphe", label: "Hai bờ", small: 4, large: 1, animals: { small: 95, large: 230 } }
]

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

/** The most sheep and pigs together on a map: no more come while there are that many. */
export function getMaxAnimals(name: string): number {
    const style = MAP_STYLES.find(({ prefix }) => name.startsWith(prefix))
    return style?.animals[getMapSize(name) === 144 ? "small" : "large"] ?? 0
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
