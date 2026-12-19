import { spawn } from "child_process"
import path from "path"
import WebSocket from "ws"
import { openDatabase, type Db } from "../src/db"

/** The tests' database (see docker-compose.yml): tests that need it are skipped without it. */
export const TEST_URL = process.env.TEST_DATABASE_URL
export const needsDb = { skip: (TEST_URL ? false : "TEST_DATABASE_URL is not set") as string | false }

/** Every table emptied, children first. */
export async function clearTables(db: Db) {
    for (const table of ["match_replays", "match_players", "matches", "sessions", "users"]) await db.execute(`DELETE FROM ${table}`)
}

/** The tests' database, migrated and empty. */
export async function testDb(): Promise<Db> {
    const db = await openDatabase(TEST_URL!)
    await clearTables(db)
    return db
}

/** The built server (npm test builds it first) on a free port, with `env` (DATABASE_URL...). The child is killed
 * by `stop()` (call it in after()), when the server does not start in time, and when this process exits. */
export function startServer(env: Record<string, string>): Promise<{ host: string, stop(): void, onExit(listener: (code: number | null) => void): void }> {
    const child = spawn(process.execPath, [path.join(__dirname, "../dist/server.cjs"), "--port", "0"], {
        env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"]
    })
    const stop = () => { child.kill() }
    process.once("exit", stop)
    return new Promise((resolve, reject) => {
        let out = ""
        const timer = setTimeout(() => { stop(); reject(new Error(`server did not start:\n${out}`)) }, 20000)
        const read = (chunk: Buffer) => {
            out += chunk
            const address = /game server on http:\/\/([\d.]+:\d+)/.exec(out)
            if (address && /database ready|no database/.test(out)) {
                clearTimeout(timer)
                resolve({ host: address[1], stop, onExit: listener => { child.on("exit", listener) } })
            }
        }
        child.stdout.on("data", read)
        child.stderr.on("data", read)
        child.on("error", error => { clearTimeout(timer); reject(error) })
        // Rejecting after the server has started does nothing.
        child.on("exit", code => { clearTimeout(timer); process.off("exit", stop); reject(new Error(`server exited (${code}):\n${out}`)) })
    })
}

/** A player's connection: what came, waiting for a message, sending one. Answers the server's pings. */
export function connect(host: string, query: Record<string, string>, headers: Record<string, string> = {}) {
    const ws = new WebSocket(`ws://${host}/ws?${new URLSearchParams(query)}`, { headers })
    const messages: any[] = []
    const waiting: { match: (m: any) => boolean, done: (m: any) => void }[] = []
    ws.on("message", raw => {
        const message = JSON.parse(String(raw))
        if (message.t === "sp") ws.send(JSON.stringify({ t: "sp", at: message.at }))
        messages.push(message)
        for (const waiter of [...waiting]) if (waiter.match(message)) { waiting.splice(waiting.indexOf(waiter), 1); waiter.done(message) }
    })
    ws.on("error", () => {})
    const closed = new Promise<{ code: number, reason: string }>(resolve => ws.on("close", (code, reason) => resolve({ code, reason: String(reason) })))
    return {
        ws, messages, closed,
        send: (message: object) => ws.send(JSON.stringify(message)),
        next(match: (m: any) => boolean, ms = 5000): Promise<any> {
            const found = messages.find(match)
            if (found) return Promise.resolve(found)
            return new Promise((resolve, reject) => {
                const timer = setTimeout(() => reject(new Error("no such message among: " + JSON.stringify(messages.map(m => m.t)))), ms)
                waiting.push({ match, done: message => { clearTimeout(timer); resolve(message) } })
            })
        },
        close: () => ws.close()
    }
}
