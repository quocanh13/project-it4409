/**
 * Online play is a lockstep match, as RTS games play it: every player's page runs the whole match itself
 * (see OnlineGame) and the server only passes on what the players do. The match goes in turns of
 * TICKS_PER_TURN steps. What a player does is sent for a turn a little ahead (its input delay, set by the
 * server from its ping); the server gathers what every player sent for a turn into a bundle and sends it to all
 * of them; each page tells the server it has the bundle, and once every player has it the server says "go".
 * Only then does a page play that turn, with the bundle's commands at its start: every page plays the same
 * commands at the same step, and the match stays the same everywhere. As in a MOBA the server keeps the time
 * and waits for nobody: a turn closes and gets its "go" at its time, so a slow connection only makes its own
 * player late (its orders come in a later turn, its page catches up).
 *
 * This file holds what goes over the wire and the connection, which also measures the network.
 */

/** What a player does. Entities are given by their id: the same on every page (see OnlineGame). */
export type Command =
    | { type: "move", units: number[], x: number, y: number }
    | { type: "target", units: number[], target: number }
    | { type: "train", building: number, unit: string }
    | { type: "build", building: string, x: number, y: number }

/** The commands of a turn: [player, command], in the order they are played. */
export type Bundle = [number, Command][]

/** Before the match: who is in the room, who of them is ready, and who the host is (it chooses the map and
 * starts the match). */
export interface LobbyMessage {
    t: "lobby", you: number, room: string, map: string, players: number[], host: number, ready: number[]
    /** The names of the players in the room, by slot: the account's name, or a guest's "Người chơi N". */
    names: Record<number, string>
    maxPlayers: number
    /** Kept by the page to come back as the same player (after it reloads for another map). */
    token: string
}
/** What the server did not do for this player, and why: NOT_HOST, UNKNOWN_MAP, or NOT_READY (with who). */
export interface RefusedMessage { t: "refused", reason: string, players?: number[] }
/** The match starts (or is already on, for a player who comes in late or back). */
export interface StartMessage {
    t: "start", you: number, room: string, map: string, layout: number, seed: number, players: number[]
    /** Turns between sending a command and the turn it is played in. */
    delay: number
    /** The bundles played so far and the last turn every player has, for a player who comes in late. */
    turns?: [number, Bundle][]
    go?: number
    published?: number
    /** Kept by the page to come back as the same player after losing the connection. */
    token: string
}
export interface ServerMessage {
    t: "lobby" | "refused" | "start" | "b" | "g" | "w" | "desync" | "info" | "pong" | "left" | "joined" | "sp" | "delay" | "saved"
    [key: string]: unknown
}

const KEEP = 100

/** Where a match's turns come from: the server (NetClient), or a recorded match (ReplaySource). */
export interface TurnSource {
    readonly ping: number[]
    bytesIn: number
    bytesOut: number
    onMessage?: (message: ServerMessage) => void
    onClose?: (reason: string) => void
    send(message: object): void
    close(): void
}

export class NetClient implements TurnSource {
    private ws: WebSocket
    private pinger: number
    readonly ping: number[] = []
    bytesIn = 0
    bytesOut = 0
    onMessage?: (message: ServerMessage) => void
    onClose?: (reason: string) => void

    constructor(url: string) {
        this.ws = new WebSocket(url)
        this.ws.onmessage = event => {
            const data = String(event.data)
            this.bytesIn += data.length
            const message = JSON.parse(data) as ServerMessage
            if (message.t === "pong") keep(this.ping, performance.now() - Number(message.at))
            else this.onMessage?.(message)
        }
        this.ws.onclose = event => {
            window.clearInterval(this.pinger)
            this.onClose?.(event.reason || `mã ${event.code}`)
        }
        this.pinger = window.setInterval(() => this.send({ t: "ping", at: performance.now() }), 1000)
    }

    get open() {
        return this.ws.readyState === WebSocket.OPEN
    }

    send(message: object) {
        if (!this.open) return
        const data = JSON.stringify(message)
        this.bytesOut += data.length
        this.ws.send(data)
    }

    close() {
        window.clearInterval(this.pinger)
        this.ws.close()
    }
}

function keep(list: number[], value: number) {
    list.push(value)
    if (list.length > KEEP) list.shift()
}

/** The p-th percentile of a list, rounded; "-" when it is empty. */
export function percentile(list: number[], p: number): string {
    if (list.length === 0) return "-"
    const sorted = [...list].sort((a, b) => a - b)
    return String(Math.round(sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]))
}

/** The room in ?online=, or null when the game is played offline. */
export function getOnlineRoom(): string | null {
    const room = new URLSearchParams(window.location.search).get("online")
    if (room === null) return null
    return room.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24) || "main"
}

/** The server's WebSocket: ?server= or this page's own server. */
export function serverUrl(query: Record<string, string>): string {
    const custom = new URLSearchParams(window.location.search).get("server")
    const base = custom ?? `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws`
    return `${base}?${new URLSearchParams(query)}`
}
