// Small HTTP helpers shared by the server and its API.
import http from "http"

export class HttpError extends Error {
    constructor(readonly status: number, readonly code: string) { super(code) }
}

const isLocal = (peer: string) => peer === "127.0.0.1" || peer === "::1" || peer === "::ffff:127.0.0.1"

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

/** No Origin (not a browser), or one on this host: a page on another site cannot act with the player's cookie. */
export function sameOrigin(req: http.IncomingMessage): boolean {
    const origin = req.headers.origin
    if (!origin) return true
    try { return new URL(origin).host === req.headers.host }
    catch { return false }
}

/** The request is sent as application/json (a form on another site cannot send that without a preflight). */
export function requireJson(req: http.IncomingMessage) {
    const type = String(req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase()
    if (type !== "application/json") throw new HttpError(400, "BAD_REQUEST")
}

/** The request's body: a JSON object of at most `limit` bytes, sent as application/json. A longer one is 413
 * TOO_LARGE: the answer must carry `Connection: close` (the rest of the body is read and dropped, not stored,
 * until the connection closes after it). Anything else wrong with it is 400 BAD_REQUEST. */
export function readJson(req: http.IncomingMessage, limit = 4096): Promise<Record<string, unknown>> {
    return new Promise((resolve, reject) => {
        const fail = (error: HttpError) => { done = true; reject(error) }
        let done = false
        try { requireJson(req) }
        catch (error) { return reject(error) }
        if (Number(req.headers["content-length"]) > limit) { req.resume(); return fail(new HttpError(413, "TOO_LARGE")) }
        const chunks: Buffer[] = []
        let size = 0
        req.on("data", (chunk: Buffer) => {
            if (done) return
            size += chunk.length
            if (size > limit) { chunks.length = 0; req.resume(); return fail(new HttpError(413, "TOO_LARGE")) }
            chunks.push(chunk)
        })
        req.on("end", () => {
            if (done) return
            done = true
            try {
                const value = JSON.parse(Buffer.concat(chunks).toString("utf8"))
                if (value && typeof value === "object" && !Array.isArray(value)) resolve(value)
                else reject(new HttpError(400, "BAD_REQUEST"))
            }
            catch { reject(new HttpError(400, "BAD_REQUEST")) }
        })
        req.on("error", () => { if (!done) fail(new HttpError(400, "BAD_REQUEST")) })
    })
}

export function sendJson(res: http.ServerResponse, status: number, body?: unknown, headers: http.OutgoingHttpHeaders = {}) {
    if (body === undefined) { res.writeHead(status, { "cache-control": "no-store", ...headers }).end(); return }
    res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers })
        .end(JSON.stringify(body))
}
