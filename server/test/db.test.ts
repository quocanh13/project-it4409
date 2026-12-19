import { test } from "node:test"
import assert from "node:assert/strict"
import { migrate } from "../src/db"
import { needsDb, TEST_URL, testDb } from "./helpers"

test("migrations run twice without error and make every table", needsDb, async () => {
    await migrate(TEST_URL!)
    await migrate(TEST_URL!)
    const db = await testDb()
    try {
        const tables = (await db.query<Record<string, string>>("SHOW TABLES")).map(row => Object.values(row)[0]).sort()
        assert.deepEqual(tables, ["match_players", "match_replays", "matches", "schema_migrations", "sessions", "users"])
        const versions = await db.query<{ version: number }>("SELECT version FROM schema_migrations")
        assert.deepEqual(versions.map(row => row.version), [1])
    }
    finally { await db.close() }
})

test("text keeps its Vietnamese letters, and a transaction rolls back on error", needsDb, async () => {
    const db = await testDb()
    try {
        const { insertId } = await db.execute("INSERT INTO users (username, display_name, password_hash) VALUES (?, ?, ?)", ["bao", "Bảo Nguyễn", "x"])
        const [row] = await db.query<{ display_name: string }>("SELECT display_name FROM users WHERE id = ?", [insertId])
        assert.equal(row.display_name, "Bảo Nguyễn")
        await assert.rejects(db.transaction(async tx => {
            await tx.execute("INSERT INTO users (username, display_name, password_hash) VALUES (?, ?, ?)", ["lan", "Lan", "x"])
            throw new Error("stop")
        }))
        assert.equal((await db.query("SELECT id FROM users WHERE username = 'lan'")).length, 0)
    }
    finally { await db.close() }
})

test("every connection works in UTC", needsDb, async () => {
    const db = await testDb()
    try {
        const [row] = await db.query<{ tz: string }>("SELECT @@session.time_zone AS tz")
        assert.equal(row.tz, "+00:00")
        const { insertId } = await db.execute("INSERT INTO users (username, display_name, password_hash) VALUES ('utc', 'Utc', 'x')")
        const [user] = await db.query<{ created_at: Date }>("SELECT created_at FROM users WHERE id = ?", [insertId])
        assert.ok(Math.abs(user.created_at.getTime() - Date.now()) < 10_000)
    }
    finally { await db.close() }
})

test("a migration that failed halfway (tables made, not recorded) is finished by the next start", needsDb, async () => {
    const db = await testDb()
    try {
        await db.execute("DROP TABLE match_replays")
        await db.execute("DELETE FROM schema_migrations")
        await migrate(TEST_URL!)
        const tables = (await db.query<Record<string, string>>("SHOW TABLES")).map(row => Object.values(row)[0])
        assert.ok(tables.includes("match_replays"))
        assert.deepEqual((await db.query<{ version: number }>("SELECT version FROM schema_migrations")).map(row => row.version), [1])
    }
    finally { await db.close() }
})
