// The matches in the database: written when one starts and ends (see main.ts), read for the history page.
import type { Db } from "./db"
import type { PlayerResult } from "./outcome"

export const REPLAY_FORMAT = 1

export interface MatchStart {
    room: string, map: string, layout: number, seed: number, gameVersion: string, startedAt: Date
    players: { slot: number, userId: number | null, name: string }[]
}

export interface MatchEnd {
    status: "finished" | "desync" | "abandoned"
    endedAt: Date
    turns: number | null
    finalHash: string | null
    results: Record<number, PlayerResult | null>
    /** The replay, gzipped JSON (see spec §5); none for an abandoned match. */
    replay: Buffer | null
}

export interface MatchSummary {
    id: number, map: string, startedAt: string, durationS: number | null, status: string
    you: { slot: number, result: PlayerResult | null }
    players: { slot: number, name: string, result: PlayerResult | null }[]
    replay: boolean
}

export async function recordStart(db: Db, start: MatchStart): Promise<number> {
    return db.transaction(async tx => {
        const { insertId } = await tx.execute(
            "INSERT INTO matches (room, map, layout, seed, game_version, started_at) VALUES (?, ?, ?, ?, ?, ?)",
            [start.room, start.map, start.layout, start.seed, start.gameVersion, start.startedAt])
        if (start.players.length)
            await tx.execute("INSERT INTO match_players (match_id, slot, user_id, display_name) VALUES ?",
                [start.players.map(player => [insertId, player.slot, player.userId, player.name])])
        return insertId
    })
}

export async function recordEnd(db: Db, id: number, end: MatchEnd): Promise<void> {
    await db.transaction(async tx => {
        await tx.execute("UPDATE matches SET status = ?, ended_at = ?, turns = ?, final_hash = ? WHERE id = ?",
            [end.status, end.endedAt, end.turns, end.finalHash, id])
        for (const [slot, result] of Object.entries(end.results))
            await tx.execute("UPDATE match_players SET result = ? WHERE match_id = ? AND slot = ?", [result, id, Number(slot)])
        if (end.replay)
            await tx.execute("INSERT INTO match_replays (match_id, format_version, data) VALUES (?, ?, ?)", [id, REPLAY_FORMAT, end.replay])
    })
}

/** The matches the server was playing when it stopped: they cannot go on. */
export async function abandonUnfinished(db: Db): Promise<number> {
    return (await db.execute("UPDATE matches SET status = 'abandoned', ended_at = ? WHERE status = 'playing'", [new Date()])).affectedRows
}

interface MatchRow {
    id: number, map: string, started_at: Date, ended_at: Date | null, status: string
    slot: number, result: PlayerResult | null, has_replay: number
}
interface PlayerRow { match_id: number, slot: number, display_name: string, result: PlayerResult | null }

/** A player's matches, newest first: `limit` of them, those before the match `before` if given. */
export async function listMatches(db: Db, userId: number, before?: number, limit = 20): Promise<MatchSummary[]> {
    const rows = await db.query<MatchRow>(
        `SELECT m.id, m.map, m.started_at, m.ended_at, m.status, me.slot, me.result, (r.match_id IS NOT NULL) AS has_replay
         FROM match_players me
         JOIN matches m ON m.id = me.match_id
         LEFT JOIN match_replays r ON r.match_id = m.id
         WHERE me.user_id = ? AND (? IS NULL OR m.id < ?)
         ORDER BY m.id DESC LIMIT ?`, [userId, before ?? null, before ?? null, limit])
    if (!rows.length) return []
    const players = await db.query<PlayerRow>(
        "SELECT match_id, slot, display_name, result FROM match_players WHERE match_id IN (?) ORDER BY match_id, slot",
        [rows.map(row => row.id)])
    return rows.map(row => ({
        id: Number(row.id), map: row.map, startedAt: row.started_at.toISOString(),
        durationS: row.ended_at ? Math.round((row.ended_at.getTime() - row.started_at.getTime()) / 1000) : null,
        status: row.status, you: { slot: row.slot, result: row.result },
        players: players.filter(player => Number(player.match_id) === Number(row.id))
            .map(player => ({ slot: player.slot, name: player.display_name, result: player.result })),
        replay: Boolean(row.has_replay)
    }))
}

/** A player's matches that ended (abandoned and desync ones count as matches, not as wins or losses). Only matches
 * that had at least two players count: a solo match is recorded and listed, but is no win or loss. */
export async function userStats(db: Db, userId: number) {
    const [row] = await db.query<{ matches: number, wins: string | null, losses: string | null, left_count: string | null }>(
        `SELECT COUNT(*) AS matches, SUM(mp.result = 'win') AS wins, SUM(mp.result = 'lose') AS losses,
                SUM(mp.result = 'left') AS left_count
         FROM match_players mp JOIN matches m ON m.id = mp.match_id
         WHERE mp.user_id = ? AND m.status <> 'playing'
           AND (SELECT COUNT(*) FROM match_players other WHERE other.match_id = mp.match_id) >= 2`, [userId])
    return { matches: Number(row.matches), wins: Number(row.wins ?? 0), losses: Number(row.losses ?? 0), left: Number(row.left_count ?? 0) }
}

export async function getReplay(db: Db, id: number): Promise<Buffer | null> {
    const [row] = await db.query<{ data: Buffer }>("SELECT data FROM match_replays WHERE match_id = ?", [id])
    return row ? row.data : null
}
