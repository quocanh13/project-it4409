// Accounts (see spec §6): scrypt passwords, sessions in a cookie (only their sha256 in the database), and
// limits on login attempts.
import crypto from "crypto"
import type { Db } from "./db"

const SCRYPT = { N: 2 ** 15, r: 8, p: 1, keylen: 32 }
/** scrypt needs 128 * N * r bytes (32 MiB here): more than Node's default limit allows. */
const MAXMEM = 64 * 1024 * 1024

function scrypt(password: string, salt: Buffer, keylen: number, options: crypto.ScryptOptions): Promise<Buffer> {
    return new Promise((resolve, reject) =>
        crypto.scrypt(password, salt, keylen, options, (error, key) => error ? reject(error) : resolve(key)))
}

export async function hashPassword(password: string): Promise<string> {
    const salt = crypto.randomBytes(16)
    const hash = await scrypt(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: MAXMEM })
    return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${hash.toString("base64")}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
    const [kind, n, r, p, salt, hash] = stored.split("$")
    if (kind !== "scrypt" || !salt || !hash) return false
    const expected = Buffer.from(hash, "base64")
    const actual = await scrypt(password, Buffer.from(salt, "base64"), expected.length, { N: +n, r: +r, p: +p, maxmem: MAXMEM })
    return crypto.timingSafeEqual(actual, expected)
}

/** Checked for a name nobody has: as slow as a real check, so the time does not tell which names exist. */
export const DUMMY_HASH = `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${Buffer.alloc(16).toString("base64")}$${Buffer.alloc(32, 1).toString("base64")}`

export const checkUsername = (value: unknown): string | null =>
    typeof value === "string" && /^[a-zA-Z0-9_]{3,20}$/.test(value) ? value.toLowerCase() : null

export const checkPassword = (value: unknown): string | null =>
    typeof value === "string" && value.length >= 8 && value.length <= 72 ? value : null

export function checkDisplayName(value: unknown): string | null {
    if (typeof value !== "string") return null
    const name = value.trim()
    return name.length && [...name].length <= 24 && !/[\p{Cc}\p{Cf}]/u.test(name) ? name : null
}

// ---- sessions
const SESSION_DAYS = 30
/** `refreshed`: the session was extended (see sessionUser); its cookie should be too. */
export interface SessionUser { id: number, username: string, displayName: string, refreshed?: true }

const tokenHash = (token: string) => crypto.createHash("sha256").update(token).digest()

export async function createSession(db: Db, userId: number): Promise<string> {
    const token = crypto.randomBytes(32).toString("base64url")
    await db.execute(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, NOW(3) + INTERVAL ${SESSION_DAYS} DAY)`,
        [tokenHash(token), userId])
    return token
}

/** The user of a session that has not expired. Used more than a day after its last use, it lasts 30 days more
 * (`refreshed`: the browser's cookie must be extended as well). */
export async function sessionUser(db: Db, token: string): Promise<SessionUser | null> {
    const hash = tokenHash(token)
    const [row] = await db.query<{ id: number, username: string, display_name: string, stale: number }>(
        `SELECT u.id, u.username, u.display_name, (s.last_used_at < NOW(3) - INTERVAL 1 DAY) AS stale
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > NOW(3)`, [hash])
    if (!row) return null
    const user: SessionUser = { id: Number(row.id), username: row.username, displayName: row.display_name }
    if (!row.stale) return user
    await db.execute(
        `UPDATE sessions SET last_used_at = NOW(3), expires_at = NOW(3) + INTERVAL ${SESSION_DAYS} DAY WHERE token_hash = ?`, [hash])
    return { ...user, refreshed: true }
}

export async function deleteSession(db: Db, token: string): Promise<void> {
    await db.execute("DELETE FROM sessions WHERE token_hash = ?", [tokenHash(token)])
}

export async function deleteExpiredSessions(db: Db): Promise<number> {
    return (await db.execute("DELETE FROM sessions WHERE expires_at <= NOW(3)")).affectedRows
}

// ---- cookies
export function readCookie(header: string | undefined, name: string): string | null {
    for (const part of (header ?? "").split(";")) {
        const at = part.indexOf("=")
        if (at > 0 && part.slice(0, at).trim() === name) {
            try { return decodeURIComponent(part.slice(at + 1).trim()) } catch { return null }
        }
    }
    return null
}

export const sessionCookie = (token: string, secure: boolean, sameSite: "Lax" | "None" = "Lax") =>
    `sid=${token}; HttpOnly; SameSite=${sameSite}; Path=/; Max-Age=${SESSION_DAYS * 86400}${secure || sameSite === "None" ? "; Secure" : ""}`
export const clearSessionCookie = (secure: boolean, sameSite: "Lax" | "None" = "Lax") =>
    `sid=; HttpOnly; SameSite=${sameSite}; Path=/; Max-Age=0${secure || sameSite === "None" ? "; Secure" : ""}`

// ---- limits
/** At most `limit` attempts per key in a sliding window of `windowMs`. Kept in memory: one server process. */
export class AttemptLimiter {
    private hits = new Map<string, number[]>()
    constructor(private limit: number, private windowMs: number) {}

    private recent(key: string, now: number) {
        const list = (this.hits.get(key) ?? []).filter(at => now - at < this.windowMs)
        this.hits.set(key, list)
        return list
    }
    /** Counts an attempt; false (not counted) when the key already had `limit` in the window. */
    allow(key: string, now = Date.now()): boolean {
        const list = this.recent(key, now)
        if (list.length >= this.limit) return false
        list.push(now)
        return true
    }
    blocked(key: string, now = Date.now()): boolean {
        return this.recent(key, now).length >= this.limit
    }
    record(key: string, now = Date.now()) {
        this.recent(key, now).push(now)
    }
    sweep(now = Date.now()) {
        for (const key of [...this.hits.keys()]) if (!this.recent(key, now).length) this.hits.delete(key)
    }
}
