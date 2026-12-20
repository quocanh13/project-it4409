// The REST API (see spec §7). A route is an entry of `routes`: its method, its path (the groups are passed as
// params) and what it does; an HttpError it throws becomes { error: code }.
import http from "http"
import {
    AttemptLimiter, checkDisplayName, checkPassword, checkUsername, clearSessionCookie, createSession, deleteSession,
    DUMMY_HASH, hashPassword, readCookie, sessionCookie, sessionUser, verifyPassword, type SessionUser
} from "./auth"
import type { Db } from "./db"
import { clientIp, corsHeaders, crossSite, HttpError, isSecure, readJson, requireJson, sameOrigin, sendJson } from "./http"
import { getReplay, listMatches, userStats } from "./records"

export interface ApiDeps {
    db: () => Db | null
    log?: (text: string) => void
    /** Attempts to log in or register per address per minute (10). */
    limits?: { perIp: number }
}

/** The user whose session cookie came with the request. */
export async function userFromRequest(db: Db, req: http.IncomingMessage): Promise<SessionUser | null> {
    const token = readCookie(req.headers.cookie, "sid")
    return token ? sessionUser(db, token) : null
}

const publicUser = (user: SessionUser) => ({ id: user.id, username: user.username, displayName: user.displayName })

/** The database cannot be reached (mysql2 error codes, or any error that closed the connection). */
const DB_DOWN = new Set(["ECONNREFUSED", "PROTOCOL_CONNECTION_LOST", "ETIMEDOUT", "ER_CON_COUNT_ERROR"])
const databaseDown = (error: unknown) => {
    const { code, fatal } = (error ?? {}) as { code?: string, fatal?: boolean }
    return fatal === true || (typeof code === "string" && DB_DOWN.has(code))
}

type Handler = (req: http.IncomingMessage, res: http.ServerResponse, db: Db, url: URL, params: string[]) => Promise<void>

export function createApi(deps: ApiDeps) {
    const perIp = new AttemptLimiter(deps.limits?.perIp ?? 10, 60_000)
    const perName = new AttemptLimiter(5, 15 * 60_000)
    setInterval(() => { perIp.sweep(); perName.sweep() }, 60_000).unref()

    const attempt = (req: http.IncomingMessage) => {
        if (!perIp.allow(clientIp(req))) throw new HttpError(429, "TOO_MANY_ATTEMPTS")
    }
    const cookieSite = (req: http.IncomingMessage) => crossSite(req) ? "None" as const : "Lax" as const
    const signedIn = async (req: http.IncomingMessage, res: http.ServerResponse, db: Db, user: SessionUser, status: number) => {
        const token = await createSession(db, user.id)
        sendJson(res, status, { user: publicUser(user) }, { "set-cookie": sessionCookie(token, isSecure(req), cookieSite(req)) })
    }
    const signedInUser = async (req: http.IncomingMessage, db: Db) => {
        const user = await userFromRequest(db, req)
        if (!user) throw new HttpError(401, "UNAUTHORIZED")
        return user
    }

    const routes: { method: "GET" | "POST", path: RegExp, run: Handler }[] = [
        { method: "POST", path: /^\/api\/register$/, run: async (req, res, db) => {
            attempt(req)
            const body = await readJson(req)
            const username = checkUsername(body.username)
            if (!username) throw new HttpError(400, "INVALID_USERNAME")
            const password = checkPassword(body.password)
            if (!password) throw new HttpError(400, "INVALID_PASSWORD")
            // No display name: the name as typed.
            const displayName = body.displayName === undefined || body.displayName === "" ? String(body.username) : checkDisplayName(body.displayName)
            if (!displayName) throw new HttpError(400, "INVALID_DISPLAY_NAME")
            const hash = await hashPassword(password)
            let id: number
            try {
                id = (await db.execute("INSERT INTO users (username, display_name, password_hash) VALUES (?, ?, ?)", [username, displayName, hash])).insertId
            }
            catch (error) {
                if ((error as { code?: string }).code === "ER_DUP_ENTRY") throw new HttpError(409, "USERNAME_TAKEN")
                throw error
            }
            await signedIn(req, res, db, { id, username, displayName }, 201)
        } },
        { method: "POST", path: /^\/api\/login$/, run: async (req, res, db) => {
            attempt(req)
            const body = await readJson(req)
            const username = checkUsername(body.username) ?? ""
            if (username && perName.blocked(username)) throw new HttpError(429, "TOO_MANY_ATTEMPTS")
            const [row] = username ? await db.query<{ id: number, username: string, display_name: string, password_hash: string }>(
                "SELECT id, username, display_name, password_hash FROM users WHERE username = ?", [username]) : []
            const right = await verifyPassword(typeof body.password === "string" ? body.password : "", row?.password_hash ?? DUMMY_HASH)
            if (!row || !right) {
                if (username) perName.record(username)
                throw new HttpError(401, "INVALID_CREDENTIALS")
            }
            await signedIn(req, res, db, { id: Number(row.id), username: row.username, displayName: row.display_name }, 200)
        } },
        { method: "POST", path: /^\/api\/logout$/, run: async (req, res, db) => {
            const token = readCookie(req.headers.cookie, "sid")
            if (token) await deleteSession(db, token)
            sendJson(res, 204, undefined, { "set-cookie": clearSessionCookie(isSecure(req), cookieSite(req)) })
        } },
        { method: "GET", path: /^\/api\/me$/, run: async (req, res, db) => {
            const user = await signedInUser(req, db)
            // A session extended by this visit: so is the cookie, or the browser drops it 30 days after the login.
            const token = readCookie(req.headers.cookie, "sid")
            sendJson(res, 200, { user: publicUser(user) }, user.refreshed && token ? { "set-cookie": sessionCookie(token, isSecure(req), cookieSite(req)) } : {})
        } },
        { method: "GET", path: /^\/api\/me\/stats$/, run: async (req, res, db) => {
            sendJson(res, 200, await userStats(db, (await signedInUser(req, db)).id))
        } },
        { method: "GET", path: /^\/api\/matches$/, run: async (req, res, db, url) => {
            // Only one's own matches are listed.
            if (url.searchParams.get("mine") !== "1") throw new HttpError(400, "BAD_REQUEST")
            const before = url.searchParams.get("before")
            if (before !== null && !/^\d{1,15}$/.test(before)) throw new HttpError(400, "BAD_REQUEST")
            const user = await signedInUser(req, db)
            sendJson(res, 200, { matches: await listMatches(db, user.id, before === null ? undefined : Number(before)) })
        } },
        { method: "GET", path: /^\/api\/matches\/(\d{1,15})\/replay$/, run: async (_req, res, db, _url, [id]) => {
            const data = await getReplay(db, Number(id))
            if (!data) throw new HttpError(404, "NOT_FOUND")
            // Stored gzipped: sent as it is. A replay never changes.
            res.writeHead(200, {
                "content-type": "application/json; charset=utf-8", "content-encoding": "gzip", "content-length": data.length,
                "cache-control": "public, max-age=31536000, immutable"
            }).end(data)
        } }
    ]

    return async (req: http.IncomingMessage, res: http.ServerResponse, url: URL): Promise<void> => {
        const cors = corsHeaders(req)
        for (const [name, value] of Object.entries(cors)) res.setHeader(name, value)
        try {
            // CORS preflight (a JSON POST from a page on another site, see corsHeaders).
            if (req.method === "OPTIONS") {
                if (!sameOrigin(req)) throw new HttpError(403, "BAD_ORIGIN")
                res.writeHead(204, {
                    "access-control-allow-methods": "GET, POST, OPTIONS",
                    "access-control-allow-headers": "content-type",
                    "access-control-max-age": "600"
                }).end()
                return
            }
            const db = deps.db()
            if (!db) throw new HttpError(503, "NO_DATABASE")
            const matching = routes.filter(route => route.path.test(url.pathname))
            if (!matching.length) throw new HttpError(404, "NOT_FOUND")
            const route = matching.find(route => route.method === req.method)
            if (!route) throw new HttpError(405, "METHOD_NOT_ALLOWED")
            if (route.method === "POST") {
                if (!sameOrigin(req)) throw new HttpError(403, "BAD_ORIGIN")
                requireJson(req)
            }
            await route.run(req, res, db, url, route.path.exec(url.pathname)!.slice(1))
        }
        catch (rejected) {
            // A database that cannot be reached is the same as no database; the code of any other error is logged, never its content.
            const error = databaseDown(rejected) ? new HttpError(503, "NO_DATABASE") : rejected
            if (error instanceof HttpError) {
                if (error !== rejected) deps.log?.(`api ${req.method} ${url.pathname}: database unreachable (${(rejected as { code?: string }).code ?? "closed connection"})`)
                // Too large: the answer is sent while the client may still be sending; it ends the connection after it.
                sendJson(res, error.status, { error: error.code }, error.status === 413 ? { connection: "close" } : {})
            }
            else {
                deps.log?.(`api ${req.method} ${url.pathname}: ${(error as Error).message}`)
                if (!res.headersSent) sendJson(res, 500, { error: "INTERNAL" })
            }
        }
    }
}
