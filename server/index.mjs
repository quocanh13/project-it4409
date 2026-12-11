/**
 * Multiplayer relay server for the Phaser RTS prototype.
 *
 * It does three things:
 *   1. Serves the production build in `dist/` (unless started with --ws-only).
 *   2. Hands out 4 player slots per room and gives everyone the same map + seed.
 *   3. Relays small per-player snapshots and combat hit events over WebSocket.
 *
 * This is intentionally a test server: no JWT / accounts. Open /join/<room>
 * (or /?room=<room>) in several browsers to play together.
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DIST = path.join(ROOT, 'dist')
const PORT = Number(process.env.PORT || 3000)
const HOST = process.env.HOST || '0.0.0.0'
const WS_ONLY = process.argv.includes('--ws-only') || process.env.WS_ONLY === '1'
const MAX_PLAYERS = 4
const RECONNECT_GRACE_MS = 30_000
const EMPTY_ROOM_TTL_MS = 5 * 60_000

/** The large shipped maps. A room keeps the one picked by its first player. */
const LARGE_MAPS = [
    'ngaunhien1_400', 'ngaunhien2_400',
    'songngoi1_400', 'quandao1_400',
    'biengiua1_400', 'daorieng1_400', 'haiphe1_400'
]

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.mp3': 'audio/mpeg',
    '.ogg': 'audio/ogg',
    '.wav': 'audio/wav'
}

/** roomCode -> room */
const rooms = new Map()

const log = (...args) => console.log('[mp]', ...args)

function makeRoomCode(raw) {
    const code = String(raw ?? '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32)
    return code || 'test'
}

function isMapName(value) {
    return typeof value === 'string' && /^[a-z0-9_]{1,64}$/.test(value)
}

function randomMap() {
    return LARGE_MAPS[Math.floor(Math.random() * LARGE_MAPS.length)]
}

function parseSeed(raw) {
    const seed = Number.parseInt(String(raw ?? ''), 10)
    return Number.isFinite(seed) ? seed : Math.floor(Math.random() * 2_000_000_000)
}

function getRoom(code) {
    let room = rooms.get(code)
    if (room) return room
    room = {
        code,
        map: randomMap(),
        seed: parseSeed(undefined),
        players: new Map(),
        started: false,
        finished: false,
        matchPlayers: [],
        defeated: new Set(),
        createdAt: Date.now(),
        emptySince: Date.now()
    }
    rooms.set(code, room)
    log(`room ${code} created (map=${room.map}, seed=${room.seed})`)
    return room
}

function roster(room) {
    return [...room.players.values()]
        .filter(player => player.connected)
        .sort((a, b) => a.factionId - b.factionId)
        .map(player => ({ factionId: player.factionId, name: player.name, ready: player.ready }))
}

function send(ws, message) {
    // 1 = WebSocket.OPEN
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(message))
}

function broadcast(room, message, except) {
    for (const player of room.players.values()) {
        if (!player.connected || player.ws === except) continue
        send(player.ws, message)
    }
}

function broadcastRoster(room) {
    broadcast(room, { type: 'players', players: roster(room) })
}

function findPlayerByClientId(room, clientId) {
    if (!clientId) return undefined
    for (const player of room.players.values())
        if (player.clientId === clientId) return player
    return undefined
}

function freeFaction(room) {
    for (let factionId = 1; factionId <= MAX_PLAYERS; factionId++)
        if (!room.players.has(factionId)) return factionId
    return undefined
}

function closeRoomIfIdle(room) {
    if (room.players.size > 0) return
    if (Date.now() - room.emptySince < EMPTY_ROOM_TTL_MS) return
    rooms.delete(room.code)
    log(`room ${room.code} removed (idle)`)
}

function declareDefeat(room, factionId) {
    if (!room.started || !room.matchPlayers.includes(factionId)) return
    room.defeated.add(factionId)
    const remaining = room.matchPlayers.filter(id => !room.defeated.has(id))
    if (remaining.length !== 1) return
    broadcast(room, { type: 'result', winnerFaction: remaining[0] })
    room.started = false
    room.finished = true
    room.matchPlayers = []
}

function joinRoom(room, ws, query) {
    const clientId = String(query.get('client') ?? '').slice(0, 80)
    let player = findPlayerByClientId(room, clientId)

    if (!player) {
        if (room.started || room.finished) {
            send(ws, { type: 'error', message: 'Trận đã bắt đầu hoặc kết thúc. Hãy tạo phòng mới.' })
            ws.close(1008, 'match started')
            return undefined
        }
        // A refreshed tab has a new clientId but usually comes back while its
        // old seat is still held: give that seat back instead of shifting everyone.
        player = [...room.players.values()]
            .filter(candidate => !candidate.connected)
            .sort((a, b) => a.factionId - b.factionId)[0]
        if (player) player.clientId = clientId
    }

    if (player) {
        // A reconnecting / refreshed tab gets its old faction back.
        player.ws = ws
        player.connected = true
        clearTimeout(player.removeTimer)
        player.removeTimer = undefined
        room.emptySince = 0
        log(`room ${room.code}: ${player.name} reconnected`)
    } else {
        const factionId = freeFaction(room)
        if (factionId === undefined) {
            send(ws, { type: 'error', message: 'Phòng đã đủ 4 người chơi. Hãy dùng mã phòng khác.' })
            ws.close(1008, 'room full')
            return undefined
        }
        // The first player of a fresh room decides its map and seed.
        if (room.players.size === 0) {
            if (isMapName(query.get('map'))) room.map = query.get('map')
            if (query.get('seed') !== null) room.seed = parseSeed(query.get('seed'))
            log(`room ${room.code}: map=${room.map} seed=${room.seed}`)
        }
        room.emptySince = 0
        player = {
            factionId,
            clientId,
            name: `Player ${factionId}`,
            ws,
            connected: true,
            ready: false,
            removeTimer: undefined
        }
        room.players.set(factionId, player)
        log(`room ${room.code}: ${player.name} joined (map=${room.map}, seed=${room.seed})`)
    }

    ws._mpRoom = room
    ws._mpPlayer = player
    ws._mpAlive = true
    ws._mpClientId = clientId

    send(ws, {
        type: 'welcome',
        room: room.code,
        factionId: player.factionId,
        name: player.name,
        map: room.map,
        seed: room.seed,
        players: roster(room),
        maxPlayers: MAX_PLAYERS,
        started: room.started,
        matchFactions: room.matchPlayers,
        serverTime: Date.now()
    })
    broadcastRoster(room)
    // Ask the players already in the room to send a full snapshot at once.
    broadcast(room, { type: 'requestSnapshot' }, ws)
    return player
}

function leaveRoom(ws) {
    const room = ws._mpRoom
    const player = ws._mpPlayer
    if (!room || !player) return
    if (player.ws !== ws) return

    player.connected = false
    if (!room.started) player.ready = false
    player.ws = undefined
    player.removeTimer = setTimeout(() => {
        if (player.connected) return
        declareDefeat(room, player.factionId)
        room.players.delete(player.factionId)
        log(`room ${room.code}: ${player.name} removed`)
        if (room.players.size === 0) room.emptySince = Date.now()
        closeRoomIfIdle(room)
    }, RECONNECT_GRACE_MS)
    player.removeTimer.unref?.()

    log(`room ${room.code}: ${player.name} disconnected`)
    broadcastRoster(room)
    if (room.players.size === 0) room.emptySince = Date.now()
}

function handleMessage(ws, raw) {
    const room = ws._mpRoom
    const player = ws._mpPlayer
    if (!room || !player || player.ws !== ws) return

    let message
    try {
        message = JSON.parse(raw.toString())
    } catch {
        return
    }
    if (!message || typeof message !== 'object') return

    switch (message.type) {
        case 'ready': {
            if (room.started || room.finished) return
            player.ready = message.ready === true
            broadcastRoster(room)
            const connected = [...room.players.values()].filter(candidate => candidate.connected)
            if (connected.length >= 2 && connected.every(candidate => candidate.ready)) {
                room.started = true
                room.matchPlayers = connected.map(candidate => candidate.factionId)
                broadcast(room, { type: 'start', factions: room.matchPlayers })
                log(`room ${room.code}: match started`)
            }
            return
        }
        case 'defeat': {
            declareDefeat(room, player.factionId)
            return
        }
        case 'snapshot': {
            if (!room.started) return
            if (!Array.isArray(message.entities)) return
            if (message.entities.length > 2000) return
            broadcast(room, {
                type: 'snapshot',
                from: player.factionId,
                entities: message.entities
            }, ws)
            return
        }
        case 'hit': {
            if (!room.started) return
            const targetFaction = Number(message.targetFaction)
            if (!Number.isInteger(targetFaction)) return
            const target = room.players.get(targetFaction)
            if (!target || !target.connected) return
            send(target.ws, {
                type: 'hit',
                from: player.factionId,
                targetId: Number(message.targetId),
                targetFaction,
                damage: Number(message.damage) || 0
            })
            return
        }
        case 'ping': {
            send(ws, { type: 'pong', clientTime: message.clientTime, serverTime: Date.now() })
            return
        }
        case 'snapshotRequest': {
            broadcast(room, { type: 'requestSnapshot' }, ws)
            return
        }
        default:
            return
    }
}

function serveStatic(req, res) {
    if (WS_ONLY) {
        res.writeHead(426, { 'content-type': 'text/plain; charset=utf-8' })
        res.end('This is the WebSocket-only multiplayer server (--ws-only).\n')
        return
    }

    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)

    if (url.pathname === '/health') {
        const body = JSON.stringify({
            ok: true,
            rooms: [...rooms.values()].map(room => ({
                code: room.code,
                map: room.map,
                seed: room.seed,
                players: roster(room)
            }))
        })
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(body)
        return
    }

    // /new -> a fresh room code
    if (url.pathname === '/new') {
        const code = crypto.randomBytes(3).toString('hex')
        res.writeHead(302, { location: `/?room=${code}` })
        res.end()
        return
    }

    // /join/<code> -> /?room=<code> (the game itself lives at /)
    const join = url.pathname.match(/^\/join\/([^/]+)\/?$/)
    if (join) {
        const code = makeRoomCode(decodeURIComponent(join[1]))
        res.writeHead(302, { location: `/?room=${encodeURIComponent(code)}` })
        res.end()
        return
    }

    if (!fs.existsSync(DIST)) {
        res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' })
        res.end('Chưa có bản build. Chạy `npm run build` trước, hoặc dùng `npm run dev` + `npm run server:ws`.\n')
        return
    }

    let pathname
    try {
        pathname = decodeURIComponent(url.pathname)
    } catch {
        res.writeHead(400)
        res.end()
        return
    }
    if (pathname === '/') pathname = '/index.html'

    const file = path.resolve(DIST, `.${pathname}`)
    if (!file.startsWith(DIST + path.sep) && file !== DIST) {
        res.writeHead(403)
        res.end()
        return
    }

    fs.stat(file, (error, stats) => {
        const exists = !error && stats.isFile()
        // SPA fallback: any unknown path returns index.html.
        const target = exists ? file : path.join(DIST, 'index.html')
        fs.stat(target, (error2, stats2) => {
            if (error2 || !stats2.isFile()) {
                res.writeHead(404)
                res.end('Not found')
                return
            }
            const ext = path.extname(target).toLowerCase()
            const hashed = target.includes(`${path.sep}assets${path.sep}`)
            res.writeHead(200, {
                'content-type': MIME[ext] ?? 'application/octet-stream',
                'content-length': stats2.size,
                'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache'
            })
            fs.createReadStream(target).pipe(res)
        })
    })
}

const server = http.createServer(serveStatic)
const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 })

server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
    if (url.pathname !== '/ws') {
        socket.destroy()
        return
    }
    wss.handleUpgrade(req, socket, head, ws => {
        ws._mpUpgradeQuery = url.searchParams
        wss.emit('connection', ws, req)
    })
})

wss.on('connection', (ws) => {
    const query = ws._mpUpgradeQuery ?? new URLSearchParams()
    const room = getRoom(makeRoomCode(query.get('room')))
    const player = joinRoom(room, ws, query)
    if (!player) return

    ws.on('message', data => {
        ws._mpAlive = true
        handleMessage(ws, data)
    })
    ws.on('pong', () => { ws._mpAlive = true })
    ws.on('close', () => leaveRoom(ws))
    ws.on('error', () => leaveRoom(ws))
})

setInterval(() => {
    for (const ws of wss.clients) {
        if (ws._mpAlive === false) {
            ws.terminate()
            continue
        }
        ws._mpAlive = false
        try { ws.ping() } catch { /* already closing */ }
    }
    for (const room of [...rooms.values()]) closeRoomIfIdle(room)
}, 30_000).unref()

server.listen(PORT, HOST, () => {
    log(`listening on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`)
    if (!WS_ONLY) log(`join links: http://localhost:${PORT}/join/<room>  (or /new for a fresh room)`)
    else log('WebSocket only (-ws-only); point Vite at it with the /ws proxy')
})
