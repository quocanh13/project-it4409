// Small HTTP helpers shared by the server and its API.
import http from "http"

export class HttpError extends Error {
    constructor(readonly status: number, readonly code: string) { super(code) }
}

const isLocal = (peer: string) => peer === "127.0.0.1" || peer === "::1" || peer === "::ffff:127.0.0.1"

/** Extra page origins allowed to use the API and the WebSocket with the session cookie: WEB_ORIGIN, a
 * comma-separated list (e.g. https://game.onrender.com). Empty: only this host's own pages. */
const ALLOWED_ORIGINS = new Set((process.env.WEB_ORIGIN ?? "").split(",").map(value => {
    try { return new URL(value.trim()).origin } catch { return "" }
}).filter(Boolean))

/** The player's address. Behind a proxy on this machine (Caddy, cloudflared) every connection comes from
 * localhost: the address is then the one the proxy forwards. A forwarded address from anyone else is not
 * trusted. */
export function clientIp(req: http.IncomingMessage): string {
    const peer = req.socket.remoteAddress ?? "?"
    const forwarded = isLocal(peer) ? String(req.headers["cf-connecting-ip"] ?? req.headers["x-forwarded-for"] ?? "").split(",").pop()!.trim() : ""
    return forwarded || peer
}

/** Served as https, by the proxy on this machine. */
export function isSecure(req: http.IncomingMessage): boolean {
    return isLocal(req.socket?.remoteAddress ?? "") && req.headers["x-forwarded-proto"] === "https"
}

/** No Origin (not a browser), one on this host, or one listed in WEB_ORIGIN: a page on another site cannot
 * act with the player's cookie. */
export function sameOrigin(req: http.IncomingMessage): boolean {
    const origin = req.headers.origin
    if (!origin) return true
    try {
        const url = new URL(origin)
        return url.host === req.headers.host || ALLOWED_ORIGINS.has(url.origin)
    } catch { return false }
}

/** CORS headers for a page from a WEB_ORIGIN site calling the API on this server with its cookie. */
export function corsHeaders(req: http.IncomingMessage): http.OutgoingHttpHeaders {
    const origin = req.headers.origin
    if (!origin) return {}
    try {
        if (!ALLOWED_ORIGINS.has(new URL(origin).origin)) return {}
    } catch { return {} }
    return { "access-control-allow-origin": origin, "access-control-allow-credentials": "true", vary: "Origin" }
}

/** The page is on another site (a different host, e.g. Render frontend with the server on Cloud Run): the
 * cookie must be SameSite=None; Secure to go with cross-origin requests. Ports of one host are same-site. */
export function crossSite(req: http.IncomingMessage): boolean {
    const origin = req.headers.origin
    if (!origin) return false
    try { return new URL(origin).hostname !== new URL(`http://${req.headers.host ?? "localhost"}`).hostname }
    catch { return false }
}

/** The request is sent as application/json (a form on another site cannot send that without a preflight). */
export function requireJson(req: http.IncomingMessage) {
    const type = String(req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase()
    if (type !== "application/json") throw new HttpError(400, "BAD_REQUEST")
}

/** How much of a too long body is read and dropped before the answer is sent anyway. */
const DRAIN = 1024 * 1024

/** The request's body: a JSON object of at most `limit` bytes, sent as application/json. A longer one is 413
 * TOO_LARGE, and the answer must carry `Connection: close`. It is sent once the client has finished sending (what
 * it sent past the limit is dropped, not stored): closing the connection while the client is still writing would
 * reset it and the answer would be lost. A client that goes on past `DRAIN` bytes gets the answer at once.
 * Anything else wrong with the body is 400 BAD_REQUEST. */
export function readJson(req: http.IncomingMessage, limit = 4096): Promise<Record<string, unknown>> {
    return new Promise((resolve, reject) => {
        let done = false
        const fail = (status: number, code: string) => { if (!done) { done = true; reject(new HttpError(status, code)) } }
        try { requireJson(req) }
        catch (error) { done = true; return reject(error) }
        const chunks: Buffer[] = []
        let size = Math.max(0, Number(req.headers["content-length"]) || 0)
        let tooLarge = size > limit
        if (size > limit + DRAIN) { req.resume(); return fail(413, "TOO_LARGE") }
        size = 0
        req.on("data", (chunk: Buffer) => {
            size += chunk.length
            if (size > limit) { tooLarge = true; chunks.length = 0 }
            if (size > limit + DRAIN) return fail(413, "TOO_LARGE")
            if (!tooLarge) chunks.push(chunk)
        })
        req.on("end", () => {
            if (tooLarge) return fail(413, "TOO_LARGE")
            try {
                const value = JSON.parse(Buffer.concat(chunks).toString("utf8"))
                if (value && typeof value === "object" && !Array.isArray(value)) { done = true; resolve(value) }
                else fail(400, "BAD_REQUEST")
            }
            catch { fail(400, "BAD_REQUEST") }
        })
        req.on("error", () => fail(400, "BAD_REQUEST"))
    })
}

export function sendJson(res: http.ServerResponse, status: number, body?: unknown, headers: http.OutgoingHttpHeaders = {}) {
    if (body === undefined) { res.writeHead(status, { "cache-control": "no-store", ...headers }).end(); return }
    res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers })
        .end(JSON.stringify(body))
}
