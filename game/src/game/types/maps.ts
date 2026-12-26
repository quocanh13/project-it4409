export interface MapConfig {
    key: string,
    /** Tiled JSON map. */
    path: string,
    logicKey: string,
    /** JSON with the pathfinding grid and the starting places (see MapLogicData). */
    logicPath: string,
    terrainTilesetPrefix: string
}

/** Where a unit moves: on land, (fish) on land and in water, or (boats) in water only. */
export type MovementLayer = "land" | "amphibious" | "water"

/** A stair of a grid with height levels: its top tile; the bottom tile is the cell below it. */
export interface MapStair {
    x: number,
    y: number,
    /** Which side of the plateau the stair is on. */
    side: "left" | "right",
    to: number
}

/** What the pathfinding grid is built from. */
export interface MapGridData {
    width: number,
    height: number,
    /** Height level of each cell, -1 for water. */
    heights: number[][],
    /** 1 where a unit on land can stand. */
    walkable: number[][],
    stairs: MapStair[]
}

/** A tree, gold, sheep or pig the game creates on a map: its base cell, and (trees, gold) its variant. */
export interface MapEntity {
    type: "tree" | "gold" | "sheep" | "pig",
    x: number,
    y: number,
    variant?: number,
    /** A small shift (px), so that trees do not stand in rows. */
    dx?: number,
    dy?: number
}

/** The resources and bears of one layout of a map. */
export interface MapLayout {
    entities: MapEntity[],
    bears: [number, number][]
}

/** Content of a <map>.logic.json file written by tools/mapgen. */
export interface MapLogicData extends MapGridData {
    /** Size (px) of a tile of the map file. */
    tile: number,
    spawns: { player: number, x: number, y: number }[],
    /** The resources of the map. Decorations are only drawn and are not listed here. */
    entities: MapEntity[],
    /** Cells where bears start. */
    bears: [number, number][],
    /** The other layouts of resources and bears on the same terrain: layout 0 is entities and bears, layout i
     * (from 1) is layouts[i - 1]. A match plays one of them (see getLayoutIndex). */
    layouts?: MapLayout[],
    /** Starting fleets of the water maps: cell x, cell y, player, kind of fish. */
    fish?: [number, number, number, "harpoon" | "paddle" | "bomb"][]
}
