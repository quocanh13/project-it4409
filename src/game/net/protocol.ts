import type { PlaceableBuildingType } from "../configs/buildable"
import type { UnitType } from "../types/units"

/** One entity of a player's faction, as its own client sees it. */
export interface NetworkEntityState {
    /** Stable id, assigned by the owner client. */
    id: number
    kind: "unit" | "building"
    x: number
    y: number
    hp: number
    maxHp: number
    /** Current spritesheet texture / frame, so the other clients can mirror it. */
    texture: string
    frame?: string | number
    /** Current animation key, and how far it is (0..1). */
    anim?: string
    animProgress?: number
    flip?: boolean
    depth?: number
    altitude?: number
    /** For units and for buildings that were placed from the build menu. */
    unitType?: UnitType
    buildingType?: PlaceableBuildingType
}

export interface PlayerInfo {
    factionId: number
    name: string
    ready?: boolean
}

export type ClientMessage =
    | { type: "ready"; ready: boolean }
    | { type: "defeat" }
    | { type: "snapshot"; entities: NetworkEntityState[] }
    | { type: "hit"; targetFaction: number; targetId: number; damage: number }
    | { type: "ping"; clientTime: number }
    | { type: "snapshotRequest" }

export type ServerMessage =
    | {
        type: "welcome"
        room: string
        factionId: number
        name: string
        map: string
        seed: number
        players: PlayerInfo[]
        maxPlayers: number
        started: boolean
        matchFactions: number[]
        serverTime: number
    }
    | { type: "players"; players: PlayerInfo[] }
    | { type: "start"; factions: number[] }
    | { type: "result"; winnerFaction: number }
    | { type: "snapshot"; from: number; entities: NetworkEntityState[] }
    | { type: "hit"; from: number; targetFaction: number; targetId: number; damage: number }
    | { type: "requestSnapshot" }
    | { type: "pong"; clientTime: number; serverTime: number }
    | { type: "error"; message: string }
