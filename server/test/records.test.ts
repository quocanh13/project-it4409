import { test } from "node:test"
import assert from "node:assert/strict"
import type { Db } from "../src/db"
import { abandonUnfinished, getReplay, listMatches, recordEnd, recordStart, userStats } from "../src/records"
import { needsDb, testDb } from "./helpers"

async function user(db: Db, username: string) {
    return (await db.execute("INSERT INTO users (username, display_name, password_hash) VALUES (?, ?, 'x')", [username, username])).insertId
}
const start = (players: { slot: number, userId: number | null, name: string }[]) => ({
    room: "r1", map: "ngaunhien3", layout: 2, seed: 123, gameVersion: "abc1234", startedAt: new Date("2026-12-19T10:00:00Z"), players
})

test("a finished match is listed for its players, with its replay and their stats", needsDb, async () => {
    const db = await testDb()
    try {
        const bao = await user(db, "bao"), lan = await user(db, "lan")
        const id = await recordStart(db, start([{ slot: 1, userId: bao, name: "bao" }, { slot: 2, userId: lan, name: "lan" }, { slot: 3, userId: null, name: "Người chơi 3" }]))
        await recordEnd(db, id, {
            status: "finished", endedAt: new Date("2026-12-19T10:07:11Z"), turns: 4310, finalHash: "h1",
            results: { 1: "win", 2: "lose", 3: "left" }, replay: Buffer.from("zipped")
        })
        const [summary] = await listMatches(db, bao)
        assert.deepEqual(summary, {
            id, map: "ngaunhien3", startedAt: "2026-12-19T10:00:00.000Z", durationS: 431, status: "finished",
            you: { slot: 1, result: "win" },
            players: [{ slot: 1, name: "bao", result: "win" }, { slot: 2, name: "lan", result: "lose" }, { slot: 3, name: "Người chơi 3", result: "left" }],
            replay: true
        })
        assert.deepEqual(await userStats(db, lan), { matches: 1, wins: 0, losses: 1, left: 0 })
        assert.deepEqual(await getReplay(db, id), Buffer.from("zipped"))
    }
    finally { await db.close() }
})

test("matches still playing at start-up are abandoned, without replay or result", needsDb, async () => {
    const db = await testDb()
    try {
        const bao = await user(db, "bao")
        const id = await recordStart(db, start([{ slot: 1, userId: bao, name: "bao" }, { slot: 2, userId: null, name: "Người chơi 2" }]))
        assert.equal(await abandonUnfinished(db), 1)
        const [summary] = await listMatches(db, bao)
        assert.equal(summary.status, "abandoned")
        assert.equal(summary.replay, false)
        assert.equal(await getReplay(db, id), null)
        assert.deepEqual(await userStats(db, bao), { matches: 1, wins: 0, losses: 0, left: 0 })
        assert.equal(await abandonUnfinished(db), 0)
    }
    finally { await db.close() }
})

test("a match abandoned at start-up ends at the time the server gives, in UTC", needsDb, async () => {
    const db = await testDb()
    try {
        const bao = await user(db, "bao")
        await recordStart(db, start([{ slot: 1, userId: bao, name: "bao" }]))
        const [{ ended_at }] = await db.query<{ ended_at: Date }>("SELECT ended_at FROM matches")
        assert.equal(ended_at, null)
        await abandonUnfinished(db)
        const [row] = await db.query<{ ended_at: Date }>("SELECT ended_at FROM matches")
        assert.ok(Math.abs(row.ended_at.getTime() - Date.now()) < 5000)
    }
    finally { await db.close() }
})

test("the list is newest first, 20 at a time, from before an id", needsDb, async () => {
    const db = await testDb()
    try {
        const bao = await user(db, "bao")
        const ids: number[] = []
        for (let i = 0; i < 23; i++) ids.push(await recordStart(db, start([{ slot: 1, userId: bao, name: "bao" }])))
        const first = await listMatches(db, bao)
        assert.equal(first.length, 20)
        assert.equal(first[0].id, ids[22])
        const rest = await listMatches(db, bao, first[19].id)
        assert.deepEqual(rest.map(match => match.id), [ids[2], ids[1], ids[0]])
        assert.deepEqual(await listMatches(db, await user(db, "lan")), [])
    }
    finally { await db.close() }
})

test("stats count only matches that had at least two players, solo ones stay in the history", needsDb, async () => {
    const db = await testDb()
    try {
        const bao = await user(db, "bao"), lan = await user(db, "lan")
        const ended = { status: "finished" as const, endedAt: new Date("2026-12-19T10:05:00Z"), turns: 100, finalHash: "h", replay: null }
        const solo = await recordStart(db, start([{ slot: 1, userId: bao, name: "bao" }]))
        await recordEnd(db, solo, { ...ended, results: { 1: "win" } })
        assert.deepEqual(await userStats(db, bao), { matches: 0, wins: 0, losses: 0, left: 0 })
        assert.deepEqual((await listMatches(db, bao)).map(match => match.id), [solo])
        const duel = await recordStart(db, start([{ slot: 1, userId: bao, name: "bao" }, { slot: 2, userId: lan, name: "lan" }]))
        await recordEnd(db, duel, { ...ended, results: { 1: "win", 2: "lose" } })
        assert.deepEqual(await userStats(db, bao), { matches: 1, wins: 1, losses: 0, left: 0 })
        assert.deepEqual(await userStats(db, lan), { matches: 1, wins: 0, losses: 1, left: 0 })
    }
    finally { await db.close() }
})
