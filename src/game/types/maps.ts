export interface MapConfig {
    /** Cache key of the Tiled JSON map. */
    key: string,
    /** URL of the Tiled JSON map (built by tools/mapgen/build.py). */
    path: string,
    /** Cache key and URL of the pathfinding data that goes with the map. */
    logicKey: string,
    logicPath: string,
    /** Tilesets whose name starts with this prefix are terrain sheets, the others are object sprites. */
    terrainTilesetPrefix: string
}

export type StairSide = "left" | "right"

export interface MapCell {
    x: number,
    y: number
}

/** A stair: (x, y) is its top tile, (x, y + 1) its bottom tile. It leads up to level `to`. */
export interface MapStair extends MapCell {
    side: StairSide,
    to: number
}

export interface MapSpawn extends MapCell {
    player: number,
    /** World position (pixels) of the centre of the spawn cell. */
    worldX: number,
    worldY: number
}

export interface MapResource extends MapCell {
    type: string
}

/** Content of <map>.logic.json. */
export interface MapLogicData {
    width: number,
    height: number,
    tile: number,
    heights: number[][],
    walkable: number[][],
    stairs: MapStair[],
    spawns: { player: number, x: number, y: number }[],
    resources: MapResource[]
}
