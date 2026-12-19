import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import http from "http"
import type { AddressInfo } from "net"
import zlib from "zlib"
import { createApi, type ApiDeps } from "../src/api"
import type { Db } from "../src/db"
import { recordEnd, recordStart } from "../src/records"
import { needsDb, TEST_URL, testDb } from "./helpers"

let db: Db | null = null
const servers: http.Server[] = []

/** The API alone on a free port. */
async function serve(deps: ApiDeps): Promise<string> {
    const api = createApi(deps)
    const server = http.createServer((req, res) => { api(req, res, new URL(req.url!, "http://x")) })
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve))
    servers.push(server)
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

let base = ""
before(async () => {
    if (TEST_URL) db = await testDb()
    // The limit per address is the subject of its own test: high here, every request comes from 127.0.0.1.
    base = await serve({ db: () => db, limits: { perIp: 1000 } })
})
after(async () => { for (const server of servers) { server.closeAllConnections(); server.close() } await db?.close() })

const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) })
const cookieOf = (res: Response) => res.headers.get("set-cookie")!.split(";")[0]

test("register, me, logout", needsDb, async () => {
    const res = await post(base + "/api/register", { username: "Bao_1", password: "matkhau123", displayName: "Bảo" })
    assert.equal(res.status, 201)
    const { user } = await res.json()
    assert.equal(Number.isInteger(user.id), true)
    assert.deepEqual({ username: user.username, displayName: user.displayName }, { username: "bao_1", displayName: "Bảo" })
    assert.match(res.headers.get("set-cookie")!, /^sid=[\w-]+; HttpOnly; SameSite=Lax; Path=\/; Max-Age=2592000$/)
    const cookie = cookieOf(res)
    assert.deepEqual((await (await fetch(base + "/api/me", { headers: { cookie } })).json()).user, user)
    assert.equal((await post(base + "/api/logout", {}, { cookie })).status, 204)
    assert.equal((await fetch(base + "/api/me", { headers: { cookie } })).status, 401)
})

test("without a display name, the name as typed is used", needsDb, async () => {
    const res = await post(base + "/api/register", { username: "Hung_7", password: "matkhau123" })
    assert.equal(res.status, 201)
    assert.deepEqual(await res.json(), { user: { id: (await db!.query<{ id: number }>("SELECT id FROM users WHERE username = 'hung_7'"))[0].id, username: "hung_7", displayName: "Hung_7" } })
})

test("a name is taken whatever its case; bad fields are refused", needsDb, async () => {
    await post(base + "/api/register", { username: "lan_2", password: "matkhau123" })
    const taken = await post(base + "/api/register", { username: "LAN_2", password: "matkhau123" })
    assert.deepEqual([taken.status, await taken.json()], [409, { error: "USERNAME_TAKEN" }])
    assert.deepEqual(await (await post(base + "/api/register", { username: "x", password: "matkhau123" })).json(), { error: "INVALID_USERNAME" })
    assert.deepEqual(await (await post(base + "/api/register", { username: "hoa_3", password: "short" })).json(), { error: "INVALID_PASSWORD" })
    assert.deepEqual(await (await post(base + "/api/register", { username: "hoa_3", password: "matkhau123", displayName: " " })).json(), { error: "INVALID_DISPLAY_NAME" })
})

test("login: right and wrong, then too many wrong for the name", needsDb, async () => {
    await post(base + "/api/register", { username: "minh_4", password: "matkhau123" })
    const ok = await post(base + "/api/login", { username: "MINH_4", password: "matkhau123" })
    assert.equal(ok.status, 200)
    assert.equal((await ok.json()).user.username, "minh_4")
    const wrong = await post(base + "/api/login", { username: "minh_4", password: "saimatkhau" })
    assert.deepEqual([wrong.status, await wrong.json()], [401, { error: "INVALID_CREDENTIALS" }])
    assert.deepEqual(await (await post(base + "/api/login", { username: "nobody_5", password: "matkhau123" })).json(), { error: "INVALID_CREDENTIALS" })
    for (let i = 0; i < 4; i++) await post(base + "/api/login", { username: "minh_4", password: "saimatkhau" })
    const blocked = await post(base + "/api/login", { username: "minh_4", password: "matkhau123" })
    assert.deepEqual([blocked.status, await blocked.json()], [429, { error: "TOO_MANY_ATTEMPTS" }])
})

test("more attempts than allowed per address in a minute: 429", needsDb, async () => {
    const tight = await serve({ db: () => db, limits: { perIp: 3 } })
    const statuses = []
    for (let i = 0; i < 4; i++) statuses.push((await post(tight + "/api/login", { username: "nobody_6", password: "matkhau123" })).status)
    assert.deepEqual(statuses, [401, 401, 401, 429])
})

test("a POST from another site, or not JSON, is refused; unknown paths and methods too", needsDb, async () => {
    assert.equal((await post(base + "/api/login", { username: "a", password: "b" }, { origin: "https://evil.test" })).status, 403)
    const text = await fetch(base + "/api/login", { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" })
    assert.deepEqual([text.status, await text.json()], [400, { error: "BAD_REQUEST" }])
    assert.equal((await fetch(base + "/api/nothing")).status, 404)
    assert.equal((await fetch(base + "/api/login")).status, 405)
})

test("logout needs application/json too, and does not sign out otherwise", needsDb, async () => {
    const cookie = cookieOf(await post(base + "/api/register", { username: "tam_8", password: "matkhau123" }))
    const text = await fetch(base + "/api/logout", { method: "POST", headers: { cookie, "content-type": "text/plain" }, body: "x" })
    assert.deepEqual([text.status, await text.json()], [400, { error: "BAD_REQUEST" }])
    const bare = await fetch(base + "/api/logout", { method: "POST", headers: { cookie } })
    assert.equal(bare.status, 400)
    assert.equal((await fetch(base + "/api/me", { headers: { cookie } })).status, 200)
    assert.equal((await post(base + "/api/logout", {}, { cookie, origin: "https://evil.test" })).status, 403)
    assert.equal((await fetch(base + "/api/me", { headers: { cookie } })).status, 200)
})

test("a body over 4 KB is 413 TOO_LARGE, delivered, and the connection closes; malformed JSON is 400", needsDb, async () => {
    const big = await post(base + "/api/login", { username: "tam_8", password: "x".repeat(5000) })
    assert.deepEqual([big.status, await big.json(), big.headers.get("connection")], [413, { error: "TOO_LARGE" }, "close"])
    const bad = await fetch(base + "/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: "{nope" })
    assert.deepEqual([bad.status, await bad.json()], [400, { error: "BAD_REQUEST" }])
})

test("without a database the API says so", async () => {
    const bare = await serve({ db: () => null })
    const res = await fetch(bare + "/api/me")
    assert.deepEqual([res.status, await res.json()], [503, { error: "NO_DATABASE" }])
})

test("a database that cannot be reached is NO_DATABASE (503); any other failure is INTERNAL (500), logged", async () => {
    let failure: unknown
    const stub = { query: async () => { throw failure }, execute: async () => { throw failure } } as unknown as Db
    const logged: string[] = []
    const url = await serve({ db: () => stub, log: text => logged.push(text) })
    for (const error of [
        Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:3307"), { code: "ECONNREFUSED" }),
        Object.assign(new Error("lost"), { code: "PROTOCOL_CONNECTION_LOST" }),
        Object.assign(new Error("timeout"), { code: "ETIMEDOUT" }),
        Object.assign(new Error("too many"), { code: "ER_CON_COUNT_ERROR" }),
        Object.assign(new Error("something else closed it"), { code: "WHATEVER", fatal: true })
    ]) {
        failure = error
        const res = await fetch(url + "/api/me", { headers: { cookie: "sid=abc" } })
        assert.deepEqual([res.status, await res.json()], [503, { error: "NO_DATABASE" }], String((error as any).code))
        const login = await post(url + "/api/login", { username: "someone", password: "matkhau123" })
        assert.deepEqual([login.status, await login.json()], [503, { error: "NO_DATABASE" }], String((error as any).code))
    }
    assert.equal(logged.length, 10)
    failure = Object.assign(new Error("syntax"), { code: "ER_PARSE_ERROR" })
    logged.length = 0
    const res = await fetch(url + "/api/me", { headers: { cookie: "sid=abc" } })
    assert.deepEqual([res.status, await res.json()], [500, { error: "INTERNAL" }])
    assert.deepEqual(logged, ["api GET /api/me: syntax"])
})

test("a player's stats, matches and a match's replay", needsDb, async () => {
    const registered = await post(base + "/api/register", { username: "hist_7", password: "matkhau123" })
    const cookie = cookieOf(registered)
    const { user } = await registered.json()
    const id = await recordStart(db!, { room: "r", map: "ngaunhien3", layout: 0, seed: 1, gameVersion: "v", startedAt: new Date(),
        players: [{ slot: 1, userId: user.id, name: "hist_7" }, { slot: 2, userId: null, name: "Người chơi 2" }] })
    await recordEnd(db!, id, { status: "finished", endedAt: new Date(), turns: 10, finalHash: "h", results: { 1: "win", 2: "lose" },
        replay: zlib.gzipSync(JSON.stringify({ end: 10 })) })
    const mine = { headers: { cookie } }
    assert.deepEqual(await (await fetch(base + "/api/me/stats", mine)).json(), { matches: 1, wins: 1, losses: 0, left: 0 })
    assert.equal((await fetch(base + "/api/me/stats")).status, 401)
    const list = await (await fetch(base + "/api/matches?mine=1", mine)).json()
    assert.equal(list.matches.length, 1)
    assert.equal(list.matches[0].you.result, "win")
    assert.equal((await (await fetch(base + `/api/matches?mine=1&before=${id}`, mine)).json()).matches.length, 0)
    assert.equal((await fetch(base + "/api/matches?mine=1")).status, 401)
    assert.equal((await fetch(base + "/api/matches", mine)).status, 400)
    assert.equal((await fetch(base + "/api/matches?mine=1&before=abc", mine)).status, 400)
    // fetch undoes the gzip itself.
    const replay = await fetch(base + `/api/matches/${id}/replay`)
    assert.equal(replay.status, 200)
    assert.equal(replay.headers.get("cache-control"), "public, max-age=31536000, immutable")
    assert.equal(replay.headers.get("content-encoding"), "gzip")
    assert.deepEqual(await replay.json(), { end: 10 })
    assert.equal((await fetch(base + "/api/matches/999999/replay")).status, 404)
})

test("a session extended by a visit gets a fresh cookie, one used the same day does not", needsDb, async () => {
    const res = await post(base + "/api/register", { username: "sliding_1", password: "matkhau123" })
    const cookie = cookieOf(res)
    assert.equal((await fetch(base + "/api/me", { headers: { cookie } })).headers.get("set-cookie"), null)
    await db!.execute("UPDATE sessions SET last_used_at = NOW(3) - INTERVAL 2 DAY")
    const again = await fetch(base + "/api/me", { headers: { cookie } })
    assert.equal(again.status, 200)
    assert.match(again.headers.get("set-cookie")!, new RegExp(`^${cookie.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000$`))
    assert.equal((await fetch(base + "/api/me", { headers: { cookie } })).headers.get("set-cookie"), null)
})
