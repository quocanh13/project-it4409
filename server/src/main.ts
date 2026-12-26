// Game server for lockstep online play (see src/game/network/NetClient.ts). Every player's page runs the
// whole match; this server only serves the built game and passes on what the players do:
//  - a player sends its commands for turn n ("s"); once every player of the room has, the server sends the
//    bundle of turn n to all ("b");
//  - each page tells it has the bundle ("a"); once every player has it, the server says "go" ("g"), and only
//    then do the pages play turn n;
//  - the pages send a digest of the match now and then ("h"): when two differ the match has split ("desync").
// As in a MOBA the server keeps the time, 10 turns a second, and waits for nobody: a turn is closed at its
// time with what has come (what comes later goes in the next turn), and its "go" is sent at its time even if a
// page has not acknowledged it yet. A player with a slow connection is late on its own: its orders take longer
// and its page catches up (see OnlineGame); the others play on. Each player's input delay follows its own ping.
// It plays nothing itself and knows no rules: it checks the commands' form and how many come.
//   node server/dist/server.cjs [--port 9400] [--host 127.0.0.1] [--delay auto|<turns>] [--no-ack]
import crypto from "crypto"
import fs from "fs"
import http from "http"
import path from "path"
import zlib from "zlib"
import WebSocket, { WebSocketServer } from "ws"
import { createApi, userFromRequest } from "./api"
import { deleteExpiredSessions, type SessionUser } from "./auth"
import { openDatabase, type Db } from "./db"
import { clientIp, sameOrigin } from "./http"
import { MAP_LAYOUTS } from "./maps"
import { decideOutcome, type Report } from "./outcome"
import { abandonUnfinished, recordEnd, recordStart, type MatchEnd } from "./records"

const arg = (k: string, d: string) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d }
const PORT = +arg("port", process.env.PORT ?? "9400")
const HOST = arg("host", process.env.HOST ?? "127.0.0.1")
const ROOT = path.resolve(__dirname, "..")
/** The built Phaser game (npm run build-nolog in game/). */
const GAME = path.resolve(ROOT, "../game/dist")
const DEFAULT_MAP = "ngaunhien3"
const TYPES: Record<string, string> = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon",
    ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".woff2": "font/woff2", ".ttf": "font/ttf"
}
const MAX_ROOMS = 20, MAX_PLAYERS = 4, MAX_CONN_PER_IP = 8
/** The largest message (bytes) a page may send; a larger one closes its connection. It must hold MAX_COMMANDS orders
 * of MAX_UNITS units each, with the longest ids (about 33 KB); the rest is room to spare. */
const MAX_PAYLOAD = 10 * 1024 * 1024
const TURN_MS = 100
/** Turns between a player's order and the turn it is played in: its order must reach the server before the
 * turn is closed. With --delay auto (the default) each player's follows its own ping (see adapt); --delay <n>
 * keeps everyone's at n. */
const MIN_DELAY = 2, MAX_DELAY = 8
const FIXED_DELAY = arg("delay", "auto") === "auto" ? undefined : Math.min(MAX_DELAY, Math.max(MIN_DELAY, +arg("delay", "4")))
const START_DELAY = FIXED_DELAY ?? 3
/** --no-ack: a page plays a turn as soon as its bundle comes, without waiting until every page has it. An order
 * then takes one round trip to the server instead of two. */
const ACK = !process.argv.includes("--no-ack")
/** The time (ms) between closing a turn and its "go", for the pages to acknowledge it, before the pings are known. */
const START_WINDOW = 200
/** How long (ms) before its time a turn may get its "go" when every page has acknowledged it: the pages keep to
 * the server's time (a page with more turns ready than that is behind, see OnlineGame). */
const GO_LEAD_MS = 2 * TURN_MS
/** How often (ms) the server measures the pings, and how many it keeps per player. */
const PING_MS = 500, PINGS = 20
/** How long (ms) an empty room is kept (EMPTY_ROOM_MS overrides it, for the tests). */
const ROOM_IDLE_MS = Number.isFinite(+(process.env.EMPTY_ROOM_MS ?? "")) && process.env.EMPTY_ROOM_MS ? +process.env.EMPTY_ROOM_MS : 2 * 60 * 1000
/** How often (ms) the first connection to the database is tried again while it fails. */
const DB_RETRY_MS = 10000
/** A page this many turns behind in acknowledging is shown as lagging; this many, and it is let go. */
const LAG_TURNS = 3, KICK_TURNS = 600
const MAX_COMMANDS = 20, MAX_UNITS = 200
const COMMANDS_PER_S = 20, BURST = 40, MAX_MESSAGES_PER_S = 150
const BAD_LIMIT = 50   // refused messages in 10 s before a client is disconnected
/** How long (ms) the room's host keeps the role after leaving the lobby: a page that changes the map reloads,
 * and comes back with its token as the same player. */
const HOST_GRACE_MS = 5000

// ---- the built game --------------------------------------------------------------------------------
/** A file of the built game, only from inside GAME and only of the types above. */
function serveGame(pathname: string, req: http.IncomingMessage, res: http.ServerResponse): boolean {
    let file: string
    try { file = path.resolve(GAME, "." + decodeURIComponent(pathname)) } catch { return false }
    if (file !== GAME && !file.startsWith(GAME + path.sep)) return false
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html")
    const type = TYPES[path.extname(file).toLowerCase()]
    if (!type || !fs.existsSync(file)) return false
    const stat = fs.statSync(file)
    // The browser keeps a file an hour, then only asks whether it changed (304, no body); html is always asked.
    const modified = new Date(Math.floor(stat.mtimeMs / 1000) * 1000).toUTCString()
    const headers: http.OutgoingHttpHeaders = { "content-type": type, "last-modified": modified,
        "cache-control": file.endsWith(".html") ? "no-cache" : "max-age=3600" }
    if (req.headers["if-modified-since"] === modified) { res.writeHead(304, headers); res.end(); return true }
    // Text (the maps are large JSON) is sent gzipped: about 20 times smaller.
    if (COMPRESS.test(file) && /\bgzip\b/.test(String(req.headers["accept-encoding"] ?? ""))) {
        let zipped = gzipped.get(file)
        if (!zipped || zipped.mtime !== stat.mtimeMs) {
            zipped = { mtime: stat.mtimeMs, data: zlib.gzipSync(fs.readFileSync(file), { level: 9 }) }
            gzipped.set(file, zipped)
        }
        res.writeHead(200, { ...headers, "content-encoding": "gzip", "vary": "accept-encoding", "content-length": zipped.data.length })
        res.end(req.method === "HEAD" ? undefined : zipped.data)
        return true
    }
    res.writeHead(200, { ...headers, "content-length": stat.size })
    if (req.method === "HEAD") res.end()
    else fs.createReadStream(file).pipe(res)
    return true
}
const COMPRESS = /\.(js|json|css|html|svg)$/i
/** Gzipped text files, made once per file (and again when it changes). */
const gzipped = new Map<string, { mtime: number, data: Buffer }>()
/** Gzips the game's text files at start, so a first visitor during a match does not stall the turns. */
function gzipAll(dir = GAME) {
    let entries: fs.Dirent[]
    try { entries = fs.readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const e of entries) {
        const file = path.join(dir, e.name)
        if (e.isDirectory()) gzipAll(file)
        else if (COMPRESS.test(file)) gzipped.set(file, { mtime: fs.statSync(file).mtimeMs, data: zlib.gzipSync(fs.readFileSync(file), { level: 9 }) })
    }
}

/** How many resource layouts a map has (its first one and `layouts`), or 0 when there is no such map. */
function layoutCount(name: string): number {
    if (!/^[a-z0-9_]{1,40}$/.test(name)) return 0
    return MAP_LAYOUTS[name] ?? 0
}

// ---- rooms -----------------------------------------------------------------------------------------
type Bundle = [number, object][]
interface Player {
    slot: number, ws: WebSocket, token: string
    /** The first turn this player must send for (it plays along from there), or Infinity while it catches up. */
    from: number
    /** Its commands per turn not yet in a bundle; the last turn it has acknowledged. */
    sent: Map<number, object[]>, acked: number
    tokens: number, last: number, bad: number[]
    /** Messages in the current second. */
    second: number, count: number
    /** Round trips (ms) to its page, measured by the server. */
    pings: number[]
    /** Its input delay (turns), and how many checks in a row found it too long. */
    delay: number, lower: number
    /** In the lobby: it is ready to play (the host starts the match once every other player is). */
    ready: boolean
    /** When it came into the room: the earliest one becomes the host when the host leaves. */
    joined: number
    /** Who plays: a signed-in user's id and name (see the WebSocket upgrade), or a guest (null). */
    userId: number | null, name: string
    /** The game's version on its page (?v=), recorded with the match. */
    version: string
}
interface Room {
    id: string, map: string, layouts: number, layout?: number
    players: Map<number, Player>
    /** Kept for a player who leaves, to come back as the same player. */
    tokens: Map<string, number>
    /** Signed-in players' places: a user back in the room (another tab, another computer) takes its own. */
    users: Map<number, number>
    /** The time (ms) between closing a turn and its "go" (see adapt). */
    window: number
    /** The player who chooses the map and starts the match (0: nobody yet), and when it left (see HOST_GRACE_MS). */
    host: number, hostLeft?: number
    match?: {
        seed: number, layout: number
        /** Every bundle so far that had commands, for a player who comes in late. */
        log: [number, Bundle][]
        /** The last turn whose bundle was sent, and the last one with "go". */
        published: number, go: number
        /** When (server clock) turn 0 was due: turn n's "go" is due TURN_MS * n later. */
        t0: number
        /** The players last shown as lagging. */
        lagging: string
        hashes: Map<number, { hash: string, player: number }>
        desync?: number
        /** The players when it started and their names; those who left since; the ends they reported. */
        players: number[], names: Record<number, string>, left: Set<number>, reports: Map<number, Report>
        /** Its id in the database once written (undefined without a database, or when writing failed). */
        record?: Promise<number | undefined>
        version: string
        /** Its end is decided (or it was abandoned): nothing more is recorded. */
        ended: boolean
    }
    emptySince: number
}
const rooms = new Map<string, Room>()
const counters = { messages: 0, commands: 0, bundles: 0, refused: {} as Record<string, number>, outKB: 0, inKB: 0, desyncs: 0 }
const log = (text: string) => console.log(`${new Date().toISOString()} ${text}`)
/** The database once open (see the end of this file); null without DATABASE_URL or while it is unreachable. */
let db: Db | null = null
const api = createApi({ db: () => db, log })
const GAME_VERSION = /^[0-9A-Za-z._-]{1,40}$/

function send(player: Player, message: object | string) {
    if (player.ws.readyState !== WebSocket.OPEN) return
    const text = typeof message === "string" ? message : JSON.stringify(message)
    counters.outKB += text.length / 1024
    player.ws.send(text)
}
function broadcast(room: Room, message: object) {
    const text = JSON.stringify(message)
    for (const player of room.players.values()) send(player, text)
}

/** Who plays which side, as the pages show it. */
const names = (room: Room) => Object.fromEntries([...room.players.values()].map(player => [player.slot, player.name]))

function lobby(room: Room) {
    const players = [...room.players.keys()].sort()
    const ready = [...room.players.values()].filter(player => player.ready).map(player => player.slot).sort()
    for (const player of room.players.values()) send(player, {
        t: "lobby", you: player.slot, room: room.id, map: room.map, players, host: room.host, ready, names: names(room),
        maxPlayers: MAX_PLAYERS, token: player.token
    })
}

/** The player who has been in the room longest becomes the host (none when the room is empty). */
function passHost(room: Room) {
    const next = [...room.players.values()].sort((a, b) => a.joined - b.joined)[0]
    room.host = next?.slot ?? 0
    room.hostLeft = undefined
    if (next) log(`room ${room.id}: player ${next.slot} is the host`)
}

/** Why the host may not start the match yet: the players who are not ready. */
const notReady = (room: Room) => [...room.players.values()].filter(player => player.slot !== room.host && !player.ready)
    .map(player => player.slot).sort()

let joins = 0

/** The players who play along in turn n: the server waits for them. */
const playing = (room: Room, n: number) => [...room.players.values()].filter(player => player.from <= n)

function startMatch(room: Room) {
    if (room.match) return
    const layout = room.layout !== undefined && room.layout < room.layouts ? room.layout : crypto.randomInt(room.layouts)
    // The first turns have no commands: nobody could have sent any yet.
    const players = [...room.players.values()].sort((a, b) => a.slot - b.slot)
    room.match = {
        seed: crypto.randomInt(2 ** 31), layout, log: [], published: START_DELAY - 1, go: START_DELAY - 1,
        t0: Date.now(), lagging: "[]", hashes: new Map(),
        players: players.map(player => player.slot), names: Object.fromEntries(players.map(player => [player.slot, player.name])),
        left: new Set(), reports: new Map(), version: (room.players.get(room.host) ?? players[0]).version, ended: false
    }
    const match = room.match
    if (db) match.record = recordStart(db, {
        room: room.id, map: room.map, layout, seed: match.seed, gameVersion: match.version, startedAt: new Date(match.t0),
        players: players.map(player => ({ slot: player.slot, userId: player.userId, name: player.name }))
    }).catch(error => { log(`room ${room.id}: match not recorded: ${error.message}`); return undefined })
    for (const player of room.players.values()) {
        player.from = START_DELAY
        sendStart(room, player, true)
    }
    log(`room ${room.id}: match started (players ${[...room.players.keys()].join(",")}, layout ${layout})`)
}

/** Ends the match in the database once every player still in it has reported its end (see outcome.ts). */
function finish(room: Room) {
    const match = room.match
    if (!match || match.ended) return
    const outcome = decideOutcome({ players: match.players, left: match.left, reports: match.reports, desync: match.desync !== undefined })
    if (!outcome) return
    match.ended = true
    log(`room ${room.id}: match over at turn ${outcome.turns} (${outcome.status})`)
    // Nothing to save it in: no gzip of the whole replay either.
    if (!db || !match.record) return
    const replay = zlib.gzipSync(JSON.stringify({
        map: room.map, layout: match.layout, seed: match.seed, gameVersion: match.version, players: match.players, names: match.names,
        turns: match.log.filter(([n]) => n <= outcome.turns), end: outcome.turns, finalHash: outcome.finalHash
    }))
    save(room, { status: outcome.status, endedAt: new Date(), turns: outcome.turns, finalHash: outcome.finalHash, results: outcome.results, replay })
}

/** Writes the end of the match, then tells the pages its id (for "Xem lại"). */
function save(room: Room, end: MatchEnd) {
    const match = room.match!
    const database = db
    if (!database || !match.record) return
    match.record.then(async id => {
        if (id === undefined) return
        await recordEnd(database, id, end)
        broadcast(room, { t: "saved", id })
    }).catch(error => log(`room ${room.id}: match end not recorded: ${error.message}`))
}

/** `first`: the player is there from the first turn; otherwise it gets the match so far. */
function sendStart(room: Room, player: Player, first = false) {
    const match = room.match!
    send(player, {
        t: "start", you: player.slot, room: room.id, map: room.map, layout: match.layout, seed: match.seed,
        players: match.players, names: match.names, delay: player.delay, token: player.token,
        // A player who comes in late gets the match so far; it plays along once it has caught up.
        ...(first ? { go: match.go } : { turns: match.log, go: match.go, published: match.published })
    })
}

/** Sends the bundle of every turn that all players have sent for or whose time has come, then the "go" of every
 * turn that all players have acknowledged or whose time has come. */
function advance(room: Room, now = Date.now()) {
    const match = room.match
    if (!match || !room.players.size) return
    for (;;) {
        const n = match.published + 1
        const players = playing(room, n)
        const due = now >= match.t0 + n * TURN_MS - room.window
        if (!due && (!players.length || !players.every(player => player.sent.has(n)))) break
        const bundle: Bundle = []
        for (const player of players.sort((a, b) => a.slot - b.slot)) {
            // A player whose commands have not come: they go in a later turn (see "s").
            for (const command of player.sent.get(n) ?? []) bundle.push([player.slot, command])
            player.sent.delete(n)
        }
        match.published = n
        if (bundle.length) match.log.push([n, bundle])
        counters.bundles++
        broadcast(room, bundle.length ? { t: "b", n, c: bundle } : { t: "b", n })
    }
    for (;;) {
        const n = match.go + 1
        if (n > match.published) break
        if (now < match.t0 + n * TURN_MS - GO_LEAD_MS) break
        const due = now >= match.t0 + n * TURN_MS
        if (ACK && !due && !playing(room, n).every(player => player.acked >= n)) break
        match.go = n
        broadcast(room, { t: "g", n })
    }
}

function closeRoom(room: Room, reason: string) {
    // Nobody came back to end it: it ended when the last player left.
    if (room.match && !room.match.ended) {
        room.match.ended = true
        save(room, { status: "abandoned", endedAt: new Date(room.emptySince), turns: null, finalHash: null, results: {}, replay: null })
    }
    rooms.delete(room.id)
    for (const player of room.players.values()) player.ws.close(1011, reason)
    log(`room ${room.id} closed: ${reason}`)
}

const isId = (n: unknown) => Number.isInteger(n) && (n as number) > 0 && (n as number) < 1e7
const isIds = (a: unknown) => Array.isArray(a) && a.length > 0 && a.length <= MAX_UNITS && a.every(isId)
const isNumber = (n: unknown) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 1e6
const isName = (s: unknown) => typeof s === "string" && /^[A-Z0-9_]{1,30}$/.test(s)

/** A command with nothing more than its fields, or null. */
function checkCommand(m: any): object | null {
    switch (m?.type) {
        case "move": return isIds(m.units) && isNumber(m.x) && isNumber(m.y) ? { type: m.type, units: m.units, x: m.x, y: m.y } : null
        case "target": return isIds(m.units) && isId(m.target) ? { type: m.type, units: m.units, target: m.target } : null
        case "train": return isId(m.building) && isName(m.unit) ? { type: m.type, building: m.building, unit: m.unit } : null
        case "build": return isName(m.building) && isNumber(m.x) && isNumber(m.y) ? { type: m.type, building: m.building, x: m.x, y: m.y } : null
    }
    return null
}

// ---- HTTP ------------------------------------------------------------------------------------------
const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://x")
    if (url.pathname.startsWith("/api/")) { api(req, res, url); return }
    if (url.pathname === "/stats") {
        res.writeHead(200, { "content-type": "application/json" })
        res.end(JSON.stringify({
            rooms: [...rooms.values()].map(r => ({
                id: r.id, map: r.map, window: r.window, players: [...r.players.values()].map(p => ({
                    slot: p.slot, from: p.from === Infinity ? "catching up" : p.from, acked: p.acked, delay: p.delay, pings: p.pings.slice(-5)
                })),
                turn: r.match?.published, go: r.match?.go, desync: r.match?.desync, logged: r.match?.log.length
            })),
            ...counters, outKB: Math.round(counters.outKB), inKB: Math.round(counters.inKB),
            connections: wss.clients.size, rssMB: +(process.memoryUsage().rss / 1048576).toFixed(0)
        }, null, 1))
        return
    }
    // The game: / without a query is its main menu (see game/src/game/ui/MainMenu.ts).
    if (req.method === "GET" && serveGame(url.pathname, req, res)) return
    res.writeHead(404).end()
})

// ---- WebSocket -------------------------------------------------------------------------------------
const perIp = new Map<string, number>()
const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: MAX_PAYLOAD })

/** Connections of an address being identified: they count toward its limit before they are connections. */
const identifying = new Map<string, number>()

/** The signed-in user of an upgrade request: a guest (null) without one, without a database, with no answer in
 * 2 s, or from an address that is at its limit of connections (it is refused later; no database query for it). */
async function identify(req: http.IncomingMessage): Promise<SessionUser | null> {
    const database = db
    if (!database || !req.headers.cookie) return null
    const ip = clientIp(req)
    if ((perIp.get(ip) ?? 0) + (identifying.get(ip) ?? 0) >= MAX_CONN_PER_IP) return null
    identifying.set(ip, (identifying.get(ip) ?? 0) + 1)
    let timer: NodeJS.Timeout | undefined
    try {
        return await Promise.race([
            userFromRequest(database, req),
            new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 2000) })
        ])
    } catch { return null }
    finally {
        clearTimeout(timer)
        const left = (identifying.get(ip) ?? 1) - 1
        if (left > 0) identifying.set(ip, left); else identifying.delete(ip)
    }
}

// The cookie only counts for this site's own pages (no Origin: not a browser; or one on this host). A page on
// another site connects as a guest: it could otherwise open a connection with the player's cookie.
server.on("upgrade", (req, socket, head) => {
    if (new URL(req.url ?? "/", "http://x").pathname !== "/ws") { socket.destroy(); return }
    // Node stops listening to the socket's errors once it has emitted "upgrade", and ws only starts in
    // handleUpgrade: a reset while the database answers would otherwise be an uncaught exception.
    const onError = () => socket.destroy()
    socket.on("error", onError)
    const identified = sameOrigin(req) ? identify(req) : Promise.resolve(null)
    identified.then(user => {
        socket.removeListener("error", onError)
        // The client may have gone while the database was answering.
        if (socket.destroyed) return
        wss.handleUpgrade(req, socket, head, ws => wss.emit("connection", ws, req, user))
    })
})

wss.on("connection", (ws: WebSocket, req: http.IncomingMessage, user: SessionUser | null) => {
    const q = new URL(req.url ?? "/", "http://x").searchParams
    const roomId = (q.get("room") ?? "main").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "main"
    ws.on("error", () => {})

    const ip = clientIp(req)
    if ((perIp.get(ip) ?? 0) >= MAX_CONN_PER_IP) { ws.close(1008, "too many connections"); return }
    let room = rooms.get(roomId)
    if (!room) {
        const map = q.get("map") ?? DEFAULT_MAP
        const layouts = layoutCount(map)
        if (!layouts) { ws.close(1008, "unknown map"); return }
        if (rooms.size >= MAX_ROOMS) { ws.close(1013, "server full"); return }
        const layout = q.get("layout")
        room = {
            id: roomId, map, layouts, layout: layout && /^\d{1,3}$/.test(layout) ? +layout : undefined,
            players: new Map(), tokens: new Map(), users: new Map(), emptySince: Date.now(), window: FIXED_DELAY ? FIXED_DELAY * TURN_MS / 2 : START_WINDOW,
            host: 0
        }
        rooms.set(roomId, room)
        log(`room ${roomId} opened (map ${map})`)
    }
    let slot = 0
    // A signed-in player's own place, even from another tab: the connection there is replaced.
    const own = user ? room.users.get(user.id) : undefined
    if (own !== undefined) {
        const there = room.players.get(own)
        if (!there) slot = own
        else if (there.userId === user!.id) {
            room.players.delete(own)
            there.ws.close(4001, "replaced")
            slot = own
        }
    }
    // Back with its token: the same player as before, if that one is not here.
    const token = q.get("token") ?? ""
    const previous = room.tokens.get(token)
    if (!slot && previous && !room.players.has(previous)) slot = previous
    // The host's place is kept while it reloads (see HOST_GRACE_MS).
    const kept = room.hostLeft !== undefined ? room.host : 0
    for (let p = 1; p <= MAX_PLAYERS && !slot; p++) if (!room.players.has(p) && p !== kept) slot = p
    if (!slot) { ws.close(1013, "room full"); return }
    const version = q.get("v") ?? ""
    const player: Player = {
        slot, ws, token: previous === slot ? token : crypto.randomBytes(12).toString("hex"),
        from: Infinity, sent: new Map(), acked: -1, tokens: BURST, last: Date.now(), bad: [], second: 0, count: 0, pings: [], delay: START_DELAY, lower: 0,
        ready: false, joined: ++joins,
        userId: user?.id ?? null, name: user?.displayName ?? `Người chơi ${slot}`, version: GAME_VERSION.test(version) ? version : "unknown"
    }
    room.tokens.set(player.token, slot)
    room.players.set(slot, player)
    if (user) room.users.set(user.id, slot)
    // A player back in the match is no longer one who left.
    room.match?.left.delete(slot)
    if (!room.host) room.host = slot
    if (room.host === slot) room.hostLeft = undefined
    perIp.set(ip, (perIp.get(ip) ?? 0) + 1)
    log(`join room=${roomId} player=${slot} (${room.players.size}/${MAX_PLAYERS})${room.match ? " late" : ""}`)
    const r = room
    if (r.match) {
        // The match is on: this page plays it from the start, then plays along (see "s" below).
        sendStart(r, player)
        broadcast(r, { t: "joined", p: slot })
    }
    else lobby(r)

    const refuse = (reason: string) => {
        counters.refused[reason] = (counters.refused[reason] ?? 0) + 1
        const now = Date.now(); player.bad = player.bad.filter(t => now - t < 10000); player.bad.push(now)
        if (player.bad.length > BAD_LIMIT) ws.close(1008, "too many bad messages")
    }
    ws.on("message", raw => {
        const text = raw.toString()
        counters.messages++
        // A page sends about 21 messages a second (a turn's commands and acknowledgement, a ping).
        const second = Math.floor(Date.now() / 1000)
        if (second !== player.second) { player.second = second; player.count = 0 }
        if (++player.count > MAX_MESSAGES_PER_S) { ws.close(1008, "too many messages"); return }
        counters.inKB += text.length / 1024
        let m: any
        try { m = JSON.parse(text) } catch { refuse("BAD_JSON"); return }
        const match = r.match
        switch (m?.t) {
            case "ping": send(player, { t: "pong", at: m.at }); return
            // The answer to the server's own ping.
            case "sp": {
                const rtt = Date.now() - Number(m.at)
                if (rtt >= 0 && rtt < 60000) { player.pings.push(rtt); if (player.pings.length > PINGS) player.pings.shift() }
                return
            }
            // The lobby: only the host chooses the map and starts, once every other player is ready (alone, to
            // practise, it starts at once). What is refused is said to the player, with why.
            case "ready": {
                if (match) return
                player.ready = m.ready === true
                lobby(r)
                return
            }
            case "map": {
                if (match) return
                if (slot !== r.host) { send(player, { t: "refused", reason: "NOT_HOST" }); return }
                const map = String(m.map ?? "")
                const layouts = layoutCount(map)
                if (!layouts) { send(player, { t: "refused", reason: "UNKNOWN_MAP" }); return }
                if (map === r.map) return
                r.map = map
                r.layouts = layouts
                r.layout = undefined
                // Another map: everyone looks at it again before being ready.
                for (const other of r.players.values()) other.ready = false
                log(`room ${r.id}: map ${map}`)
                lobby(r)
                return
            }
            case "start": {
                if (match) return
                if (slot !== r.host) { send(player, { t: "refused", reason: "NOT_HOST" }); return }
                const waiting = notReady(r)
                if (waiting.length) { send(player, { t: "refused", reason: "NOT_READY", players: waiting }); return }
                startMatch(r)
                return
            }
            case "s": {
                if (!match || !Number.isInteger(m.n) || !Array.isArray(m.c) || m.c.length > MAX_COMMANDS) { refuse("BAD"); return }
                if (m.n > match.published + MAX_DELAY * 20) return
                // Too late for that turn (a page that has just caught up): its commands go in the first open turn.
                const n = Math.max(m.n, match.published + 1)
                const now = Date.now()
                player.tokens = Math.min(BURST, player.tokens + (now - player.last) / 1000 * COMMANDS_PER_S); player.last = now
                const commands: object[] = []
                for (const c of m.c) {
                    const command = checkCommand(c)
                    if (!command) { refuse("BAD_COMMAND"); continue }
                    if (player.tokens < 1) { refuse("RATE"); continue }
                    player.tokens--
                    commands.push(command)
                }
                counters.commands += commands.length
                if (player.from === Infinity) {
                    player.from = n
                    // Its pings while it caught up were slow because it was busy.
                    player.pings = []
                    log(`room ${r.id}: player ${slot} plays along from turn ${n}`)
                }
                // Turns it skipped (it should not) count as sent without commands.
                for (let k = Math.max(match.published + 1, player.from); k < n; k++) if (!player.sent.has(k)) player.sent.set(k, [])
                player.sent.set(n, [...player.sent.get(n) ?? [], ...commands].slice(0, MAX_COMMANDS * 2))
                advance(r)
                return
            }
            case "a": {
                if (!match || !Number.isInteger(m.n)) { refuse("BAD"); return }
                player.acked = Math.max(player.acked, Math.min(m.n, match.published))
                advance(r)
                return
            }
            case "over": {
                const winners = m.winners
                if (!match || !Number.isInteger(m.n) || typeof m.h !== "string" || m.h.length > 20
                    || !Array.isArray(winners) || winners.length > MAX_PLAYERS
                    || !winners.every((w: unknown) => Number.isInteger(w) && (w as number) >= 1 && (w as number) <= MAX_PLAYERS)) { refuse("BAD"); return }
                // Only the players of the match decide its end, and only at a turn the match has played.
                if (!match.players.includes(slot)) return
                if (m.n < 1 || m.n > match.published) return
                match.reports.set(slot, { n: m.n, winners: [...winners], h: m.h })
                finish(r)
                return
            }
            case "h": {
                if (!match || !Number.isInteger(m.n) || typeof m.h !== "string" || m.h.length > 20) { refuse("BAD"); return }
                const known = match.hashes.get(m.n)
                if (!known) { match.hashes.set(m.n, { hash: m.h, player: slot }); return }
                if (known.hash !== m.h && match.desync === undefined) {
                    match.desync = m.n
                    counters.desyncs++
                    log(`room ${r.id}: DESYNC at turn ${m.n} (player ${known.player}: ${known.hash}, player ${slot}: ${m.h})`)
                    broadcast(r, { t: "desync", n: m.n })
                }
                return
            }
        }
        refuse("BAD_TYPE")
    })
    ws.on("close", (code, why) => {
        perIp.set(ip, (perIp.get(ip) ?? 1) - 1)
        if (r.players.get(slot) !== player) return
        r.players.delete(slot)
        if (!r.players.size) r.emptySince = Date.now()
        // In the lobby the host may only be reloading (another map): it keeps the role a moment.
        if (slot === r.host) { if (r.match) passHost(r); else r.hostLeft = Date.now() }
        log(`leave room=${roomId} player=${slot} (${r.players.size}/${MAX_PLAYERS}): ${code} ${why.toString() || ""}`)
        // The others play on without it: its units stay where they are.
        if (r.match) {
            r.match.left.add(slot)
            broadcast(r, { t: "left", p: slot })
            advance(r)
            finish(r)
        }
        else lobby(r)
    })
})

/** A player's usual round trip (ms), the median: when it jumps now and then, its orders only come a turn or
 * two later (nobody waits, see advance), so the delay follows the usual one and orders stay quick. */
function usualPing(player: Player): number | undefined {
    if (player.pings.length < 4) return undefined
    const sorted = [...player.pings].sort((a, b) => a - b)
    return sorted[Math.floor(sorted.length / 2)]
}

/** Sets the room's window for acknowledgements from its typical connection (not the worst: a slow page does not
 * hold up the others) and each player's input delay from its own: its order must reach the server before the
 * turn closes, `window` before its "go". Longer at once, shorter after a few checks. */
function adapt(room: Room) {
    if (FIXED_DELAY !== undefined) return
    // Pages that catch up or lag behind are busy, and late anyway: they do not set the window.
    const lagging: number[] = room.match ? JSON.parse(room.match.lagging) : []
    const rtts = [...room.players.values()].filter(player => player.from !== Infinity && !lagging.includes(player.slot))
        .map(usualPing).filter((rtt): rtt is number => rtt !== undefined).sort((a, b) => a - b)
    if (rtts.length) room.window = Math.min(400, Math.max(100, Math.round(rtts[Math.floor((rtts.length - 1) / 2)] * 1.5 + 40)))
    for (const player of room.players.values()) {
        const rtt = usualPing(player)
        if (rtt === undefined) continue
        const needed = Math.min(MAX_DELAY, Math.max(MIN_DELAY, Math.ceil((rtt + (ACK ? room.window : 0) + 30) / TURN_MS)))
        let delay = player.delay
        if (needed > delay) { delay = needed; player.lower = 0 }
        else if (needed < delay && ++player.lower >= 3) { delay = needed; player.lower = 0 }
        else if (needed >= delay) player.lower = 0
        if (delay === player.delay) continue
        log(`room ${room.id}: player ${player.slot} input delay ${player.delay} -> ${delay} turns (ping ${rtt} ms, window ${room.window} ms)`)
        player.delay = delay
        if (room.match) send(player, { t: "delay", d: delay })
    }
}

/** Who is behind in acknowledging the turns: shown to everybody; much too far behind, let go. */
function checkLag(room: Room) {
    const match = room.match!
    const lagging: number[] = []
    for (const player of playing(room, match.go)) {
        if (player.acked < match.go - KICK_TURNS) player.ws.close(1013, "too slow")
        else if (player.acked < match.go - LAG_TURNS) lagging.push(player.slot)
    }
    const text = JSON.stringify(lagging)
    if (text === match.lagging) return
    match.lagging = text
    broadcast(room, { t: "w", p: lagging })
}

const TICK_MS = 20
let ticks = 0, lastTick = Date.now()
setInterval(() => {
    const now = Date.now()
    const elapsed = now - lastTick
    lastTick = now
    ticks++
    for (const room of rooms.values()) {
        const match = room.match
        if (!room.players.size) {
            // Nobody is there: the match's clock stops until somebody comes back.
            if (match) match.t0 += elapsed
            if (now - room.emptySince > ROOM_IDLE_MS) closeRoom(room, "empty")
            continue
        }
        if (ticks % (PING_MS / TICK_MS) === 0) for (const player of room.players.values()) send(player, { t: "sp", at: now })
        if (ticks % (2000 / TICK_MS) === 0) adapt(room)
        if (!match) {
            if (room.hostLeft !== undefined && now - room.hostLeft > HOST_GRACE_MS && !room.players.has(room.host)) {
                passHost(room)
                lobby(room)
            }
            continue
        }
        advance(room, now)
        if (ticks % (250 / TICK_MS) === 0) checkLag(room)
    }
}, TICK_MS)

// Only this machine by default (a tunnel forwards outside players); --host 0.0.0.0 opens it to the LAN.
{
    const t = Date.now(); gzipAll()
    let raw = 0, zip = 0; for (const [f, z] of gzipped) { raw += fs.statSync(f).size; zip += z.data.length }
    log(`gzipped ${gzipped.size} files: ${(raw / 1e6).toFixed(1)} MB -> ${(zip / 1e6).toFixed(1)} MB in ${Date.now() - t} ms`)
}
server.listen(PORT, HOST, () => {
    const address = server.address()
    const port = typeof address === "object" && address ? address.port : PORT
    log(`game server on http://${HOST}:${port}  (WebSocket /ws, stats /stats, input delay ${FIXED_DELAY ?? "auto"}${ACK ? "" : ", no ack"})`)
    // The database: accounts and match records. Without it the server plays on, for guests, recording nothing.
    if (process.env.DATABASE_URL) connectDatabase(process.env.DATABASE_URL)
    else log("no database (DATABASE_URL not set): guests only, nothing recorded")
})

/** Opens the database; while that fails, tries again every DB_RETRY_MS (each kind of failure is logged once, never the URL). */
function connectDatabase(url: string, failures = new Set<string>()) {
    openDatabase(url).then(async opened => {
        let abandoned: number
        try { abandoned = await abandonUnfinished(opened) }
        catch (error) { await opened.close().catch(() => {}); throw error }
        db = opened
        setInterval(() => deleteExpiredSessions(opened).catch(error => log(`sessions not cleaned: ${error.message}`)), 3600_000).unref()
        log(`database ready${abandoned ? ` (${abandoned} unfinished matches abandoned)` : ""}`)
    }).catch(error => {
        const kind = String(error?.code ?? error?.name ?? "error")
        if (!failures.has(kind)) {
            failures.add(kind)
            let password = ""
            try { password = decodeURIComponent(new URL(url).password) } catch {}
            let why = String(error?.message ?? error).split(url).join("<url>")
            if (password) why = why.split(password).join("***")
            log(`database unavailable (${kind}: ${why}), trying again every ${DB_RETRY_MS / 1000} s`)
        }
        setTimeout(() => connectDatabase(url, failures), DB_RETRY_MS)
    })
}
