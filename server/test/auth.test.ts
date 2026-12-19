import { test } from "node:test"
import assert from "node:assert/strict"
import {
    AttemptLimiter, checkDisplayName, checkPassword, checkUsername, clearSessionCookie, createSession, deleteExpiredSessions,
    deleteSession, DUMMY_HASH, hashPassword, readCookie, sessionCookie, sessionUser, verifyPassword
} from "../src/auth"
import { sameOrigin } from "../src/http"
import { needsDb, testDb } from "./helpers"

test("a password hashes to scrypt$..., checks, and a wrong one does not", async () => {
    const stored = await hashPassword("mật khẩu dài")
    assert.match(stored, /^scrypt\$32768\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/)
    assert.equal(await verifyPassword("mật khẩu dài", stored), true)
    assert.equal(await verifyPassword("mật khẩu sai", stored), false)
    assert.equal(await verifyPassword("anything", DUMMY_HASH), false)
    assert.equal(await verifyPassword("anything", "not a hash"), false)
})

test("names, passwords and display names are checked", () => {
    assert.equal(checkUsername("Bao_01"), "bao_01")
    for (const bad of ["ab", "a".repeat(21), "bảo", "a b", 12, null]) assert.equal(checkUsername(bad), null)
    assert.equal(checkPassword("12345678"), "12345678")
    assert.equal(checkPassword("1234567"), null)
    assert.equal(checkPassword("x".repeat(73)), null)
    assert.equal(checkDisplayName("  Bảo Nguyễn "), "Bảo Nguyễn")
    for (const bad of ["", "   ", "x".repeat(25), "a\u0007b", "a\u200Eb", 5]) assert.equal(checkDisplayName(bad), null)
})

test("cookies are read and written", () => {
    assert.equal(readCookie("a=1; sid=abc%3D; b=2", "sid"), "abc=")
    assert.equal(readCookie(undefined, "sid"), null)
    assert.equal(sessionCookie("tok", false), "sid=tok; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000")
    assert.equal(sessionCookie("tok", true), "sid=tok; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000; Secure")
    assert.equal(clearSessionCookie(false), "sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0")
})

test("the limiter allows `limit` attempts in its window", () => {
    const limiter = new AttemptLimiter(2, 1000)
    assert.equal(limiter.allow("ip", 0), true)
    assert.equal(limiter.allow("ip", 10), true)
    assert.equal(limiter.allow("ip", 20), false)
    assert.equal(limiter.allow("ip", 1011), true)
    assert.equal(limiter.blocked("name", 0), false)
    limiter.record("name", 0); limiter.record("name", 0)
    assert.equal(limiter.blocked("name", 500), true)
    assert.equal(limiter.blocked("name", 1500), false)
})

test("a request from another site is not the same origin; one without Origin is", () => {
    const req = (headers: Record<string, string>) => ({ headers }) as any
    assert.equal(sameOrigin(req({ host: "game.test", origin: "https://game.test" })), true)
    assert.equal(sameOrigin(req({ host: "game.test", origin: "https://evil.test" })), false)
    assert.equal(sameOrigin(req({ host: "game.test", origin: "garbage" })), false)
    assert.equal(sameOrigin(req({ host: "game.test" })), true)
})

test("a session finds its user until it is deleted or expires", needsDb, async () => {
    const db = await testDb()
    try {
        const { insertId } = await db.execute("INSERT INTO users (username, display_name, password_hash) VALUES ('bao', 'Bảo', 'x')")
        const token = await createSession(db, insertId)
        assert.deepEqual(await sessionUser(db, token), { id: insertId, username: "bao", displayName: "Bảo" })
        assert.equal(await sessionUser(db, token + "x"), null)
        // Used two days after its last use: it lasts 30 days from now.
        await db.execute("UPDATE sessions SET last_used_at = NOW(3) - INTERVAL 2 DAY, expires_at = NOW(3) + INTERVAL 1 HOUR")
        await sessionUser(db, token)
        const [row] = await db.query<{ days: number }>("SELECT TIMESTAMPDIFF(DAY, NOW(3), expires_at) AS days FROM sessions")
        assert.equal(Number(row.days), 29)
        await deleteSession(db, token)
        assert.equal(await sessionUser(db, token), null)
        const old = await createSession(db, insertId)
        await db.execute("UPDATE sessions SET expires_at = NOW(3) - INTERVAL 1 SECOND")
        assert.equal(await sessionUser(db, old), null)
        assert.equal(await deleteExpiredSessions(db), 1)
    }
    finally { await db.close() }
})
