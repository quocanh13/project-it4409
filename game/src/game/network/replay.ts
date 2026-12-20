import type { Bundle } from './NetClient'
import { apiUrl } from './server'

/** A recorded match (server/src/main.ts, finish; format_version 1). */
export interface ReplayData {
    map: string, layout: number, seed: number, gameVersion: string, players: number[], names: Record<string, string>
    turns: [number, Bundle][], end: number, finalHash: string
}

let current: ReplayData | undefined

/** The match in ?replay=<id>, or null. */
export function getReplayId(): number | null {
    const id = new URLSearchParams(window.location.search).get('replay')
    return id && /^\d{1,15}$/.test(id) ? Number(id) : null
}

/** Where the replay starts (?t=<turn>, after going back on the progress bar). */
export function getReplayStart(): number {
    const turn = Number.parseInt(new URLSearchParams(window.location.search).get('t') ?? '', 10)
    return Number.isFinite(turn) && turn > 0 ? turn : 0
}

export async function loadReplay(id: number): Promise<ReplayData> {
    const response = await fetch(apiUrl(`/api/matches/${id}/replay`))
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return response.json()
}

/** Loaded by main.ts before the game starts, read by GameScene. */
export const setReplay = (data: ReplayData) => { current = data }
export const getReplay = () => current
