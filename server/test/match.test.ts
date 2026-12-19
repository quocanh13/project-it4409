import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import zlib from "zlib"
import type { Db } from "../src/db"
import { connect, needsDb, startServer, TEST_URL, testDb } from "./helpers"

/** How long (ms) the test server keeps an empty room: an abandoned match is recorded then. */
const EMPTY_ROOM_MS = 1500
/** A turn the match has certainly reached when the pages are told of it: they report their end there. */
const TURN = 5

let db: Db, server: { host: string, stop(): void }
before(async () => {
    if (!TEST_URL) return
    db = await testDb()
    server = await startServer({ DATABASE_URL: TEST_URL, EMPTY_ROOM_MS: String(EMPTY_ROOM_MS) })
})
after(async () => { server?.stop(); await db?.close() })

/** Two players in a new room, the second ready, the match started and turn TURN published. */
async function startedMatch() {
    const room = "rec" + Math.random().toString(36).slice(2, 8)
    const a = connect(server.host, { room, map: "ngaunhien3", v: "test1" })
    await a.next(m => m.t === "lobby")
    const b = connect(server.host, { room, map: "ngaunhien3", v: "test1" })
    await b.next(m => m.t === "lobby" && m.players.length === 2)
    b.send({ t: "ready", ready: true })
    await a.next(m => m.t === "lobby" && m.ready.includes(2))
    a.send({ t: "start" })
    await a.next(m => m.t === "start")
    await b.next(m => m.t === "start")
    await a.next(m => m.t === "b" && m.n >= TURN)
    return { a, b, room }
}

const matchOf = async (room: string) => (await db.query<any>("SELECT * FROM matches WHERE room = ?", [room]))[0]

test("a match both players end the same way is saved as finished, with its replay", needsDb, async () => {
    const { a, b } = await startedMatch()
    const over = { t: "over", n: TURN, winners: [1], h: "abc123" }
    a.send(over)
    b.send(over)
    const saved = await a.next(m => m.t === "saved", 10000)
    const [match] = await db.query<any>("SELECT * FROM matches WHERE id = ?", [saved.id])
    assert.equal(match.status, "finished")
    assert.equal(match.turns, TURN)
    assert.equal(match.final_hash, "abc123")
    assert.equal(match.game_version, "test1")
    const players = await db.query<any>("SELECT slot, result, display_name FROM match_players WHERE match_id = ? ORDER BY slot", [saved.id])
    assert.deepEqual(players.map(p => [p.slot, p.result, p.display_name]), [[1, "win", "Người chơi 1"], [2, "lose", "Người chơi 2"]])
    const [replay] = await db.query<any>("SELECT format_version, data FROM match_replays WHERE match_id = ?", [saved.id])
    const data = JSON.parse(zlib.gunzipSync(replay.data).toString())
    assert.equal(replay.format_version, 1)
    assert.equal(data.end, TURN)
    assert.equal(data.map, "ngaunhien3")
    assert.equal(data.finalHash, "abc123")
    assert.deepEqual(data.players, [1, 2])
    assert.ok(data.turns.every(([n]: [number]) => n <= TURN))
    a.close(); b.close()
})

test("reports that differ end as desync", needsDb, async () => {
    const { a, b } = await startedMatch()
    a.send({ t: "over", n: TURN, winners: [1], h: "aaa" })
    b.send({ t: "over", n: TURN, winners: [1], h: "bbb" })
    const saved = await a.next(m => m.t === "saved", 10000)
    const [match] = await db.query<any>("SELECT status FROM matches WHERE id = ?", [saved.id])
    assert.equal(match.status, "desync")
    a.close(); b.close()
})

test("a player who left gets left, and the other's report is enough", needsDb, async () => {
    const { a, b } = await startedMatch()
    b.close()
    await a.next(m => m.t === "left")
    a.send({ t: "over", n: TURN, winners: [1], h: "ccc" })
    const saved = await a.next(m => m.t === "saved", 10000)
    const players = await db.query<any>("SELECT slot, result FROM match_players WHERE match_id = ? ORDER BY slot", [saved.id])
    assert.deepEqual(players.map(p => [p.slot, p.result]), [[1, "win"], [2, "left"]])
    a.close()
})

test("an over that is not well formed is ignored", needsDb, async () => {
    const { a, b, room } = await startedMatch()
    a.send({ t: "over", n: "x", winners: [1], h: "a" })
    a.send({ t: "over", n: TURN, winners: [9], h: "a" })
    b.send({ t: "over", n: TURN, winners: [1], h: "a" })
    await new Promise(resolve => setTimeout(resolve, 500))
    assert.equal(a.messages.some(m => m.t === "saved"), false)
    assert.equal((await matchOf(room)).status, "playing")
    // Nothing of a's bad reports counted: its good one still ends the match.
    a.send({ t: "over", n: TURN, winners: [1], h: "a" })
    await a.next(m => m.t === "saved", 10000)
    assert.equal((await matchOf(room)).status, "finished")
    a.close(); b.close()
})

test("an over for a turn the match has not played (or turn 0) is ignored", needsDb, async () => {
    const { a, b, room } = await startedMatch()
    for (const n of [0, -1, 1_000_000]) {
        a.send({ t: "over", n, winners: [1], h: "a" })
        b.send({ t: "over", n, winners: [1], h: "a" })
    }
    await new Promise(resolve => setTimeout(resolve, 500))
    assert.equal(a.messages.some(m => m.t === "saved"), false)
    assert.equal((await matchOf(room)).status, "playing")
    a.send({ t: "over", n: TURN, winners: [1], h: "a" })
    b.send({ t: "over", n: TURN, winners: [1], h: "a" })
    await a.next(m => m.t === "saved", 10000)
    assert.equal((await matchOf(room)).turns, TURN)
    a.close(); b.close()
})

test("a match everybody left is abandoned, ended when the last player left", needsDb, async () => {
    const { a, b, room } = await startedMatch()
    const before = Date.now()
    a.close(); b.close()
    await Promise.all([a.closed, b.closed])
    const after = Date.now()
    let match = await matchOf(room)
    for (let i = 0; i < 50 && match.status === "playing"; i++) {
        await new Promise(resolve => setTimeout(resolve, 200))
        match = await matchOf(room)
    }
    assert.equal(match.status, "abandoned")
    assert.equal(match.turns, null)
    const endedAt = new Date(match.ended_at).getTime()
    // When the last one left, not when the empty room was closed EMPTY_ROOM_MS later.
    assert.ok(endedAt >= before - 50 && endedAt <= after + 500, `ended_at ${endedAt - before} ms after the players began to leave`)
    assert.equal((await db.query<any>("SELECT COUNT(*) AS n FROM match_replays WHERE match_id = ?", [match.id]))[0].n, 0)
})

test("a page that comes back after a player left gets the match's own players, not the room's", needsDb, async () => {
    const { a, b, room } = await startedMatch()
    const first = a.messages.find(m => m.t === "start")
    assert.deepEqual(first.players, [1, 2])
    b.close()
    await a.next(m => m.t === "left")
    a.close()
    await a.closed
    const again = connect(server.host, { room, map: "ngaunhien3", v: "test1", token: first.token })
    const start = await again.next(m => m.t === "start")
    assert.equal(start.you, 1)
    assert.deepEqual(start.players, [1, 2])
    assert.deepEqual(start.names, first.names)
    again.close()
})
