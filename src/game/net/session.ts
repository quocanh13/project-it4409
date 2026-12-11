import type { PlayerInfo, ServerMessage } from "./protocol"

export type MultiplayerStatus = "connecting" | "online" | "reconnecting" | "offline"

export interface MultiplayerInfo {
    room: string
    factionId: number
    name: string
    map: string
    seed: number
    players: PlayerInfo[]
    maxPlayers: number
    started: boolean
    matchFactions: number[]
}

type MessageHandler = (message: ServerMessage) => void
type ChangeHandler = (session: MultiplayerSession) => void

const CLIENT_PROTOCOL_VERSION = 1
const CONNECT_TIMEOUT_MS = 10_000
const PING_INTERVAL_MS = 3_000

/** Reads `?room=code` or `/join/code`. */
export function getRoomFromUrl(): string | undefined {
    const params = new URLSearchParams(window.location.search)
    const fromQuery = params.get("room")
    const fromPath = window.location.pathname.match(/^\/join\/([^/]+)\/?$/)?.[1]
    const raw = fromQuery ?? (fromPath ? decodeURIComponent(fromPath) : undefined)
    const room = String(raw ?? "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 32)
    return room || undefined
}

/**
 * One WebSocket to the relay server. It keeps the player's room and faction,
 * reconnects after a dropped connection, and tells listeners about incoming
 * snapshots. The game itself lives in NetworkSync.
 */
export class MultiplayerSession {
    readonly clientId: string
    info!: MultiplayerInfo
    status: MultiplayerStatus = "connecting"
    latency?: number

    private socket?: WebSocket
    private messageHandlers = new Set<MessageHandler>()
    private changeHandlers = new Set<ChangeHandler>()
    private reconnectAttempts = 0
    private reconnectTimer?: number
    private pingTimer?: number
    private destroyed = false
    private welcomed = false
    /** Set while the very first welcome is still being awaited. */
    private initialCallback?: (error?: Error) => void

    constructor(readonly room: string) {
        const key = `mp-client:${room}`
        this.clientId = sessionStorage.getItem(key) ?? crypto.randomUUID()
        sessionStorage.setItem(key, this.clientId)
    }

    connect(): Promise<MultiplayerInfo> {
        return new Promise((resolve, reject) => {
            let settled = false
            const timeout = window.setTimeout(() => {
                if (settled) return
                settled = true
                this.initialCallback = undefined
                this.setStatus("offline")
                this.socket?.close()
                reject(new Error("Hết thời gian kết nối tới server multiplayer."))
            }, CONNECT_TIMEOUT_MS)

            this.initialCallback = (error?: Error) => {
                if (settled) return
                settled = true
                window.clearTimeout(timeout)
                if (error) reject(error)
                else resolve(this.info)
            }
            this.openSocket()
        })
    }

    private openSocket() {
        if (this.destroyed) return
        this.setStatus(this.welcomed ? "reconnecting" : "connecting")

        const url = new URL(`${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/ws`)
        url.searchParams.set("room", this.room)
        url.searchParams.set("client", this.clientId)
        url.searchParams.set("version", String(CLIENT_PROTOCOL_VERSION))
        const query = new URLSearchParams(window.location.search)
        const map = query.get("map")
        const seed = query.get("seed")
        if (map && !this.welcomed) url.searchParams.set("map", map)
        if (seed && !this.welcomed) url.searchParams.set("seed", seed)

        let socket: WebSocket
        try {
            socket = new WebSocket(url.toString())
        } catch (error) {
            const callback = this.initialCallback
            this.initialCallback = undefined
            callback?.(error instanceof Error ? error : new Error("Không tạo được kết nối WebSocket."))
            return
        }
        this.socket = socket

        socket.addEventListener("message", event => this.handleSocketMessage(event))
        socket.addEventListener("open", () => {
            this.reconnectAttempts = 0
        })
        socket.addEventListener("close", () => {
            if (this.socket !== socket) return
            this.socket = undefined
            this.stopPing()
            if (this.destroyed) return
            if (!this.welcomed) {
                this.setStatus("offline")
                const callback = this.initialCallback
                this.initialCallback = undefined
                callback?.(new Error("Server multiplayer đã đóng kết nối."))
                return
            }
            this.setStatus("reconnecting")
            this.scheduleReconnect()
        })
        socket.addEventListener("error", () => {
            // The close event follows; it decides whether to retry.
            if (!this.welcomed) this.setStatus("offline")
        })
    }

    private scheduleReconnect() {
        if (this.destroyed || this.reconnectTimer !== undefined) return
        const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 8000)
        this.reconnectAttempts++
        this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = undefined
            this.openSocket()
        }, delay)
    }

    private handleSocketMessage(event: MessageEvent) {
        let message: ServerMessage
        try {
            message = JSON.parse(String(event.data)) as ServerMessage
        } catch {
            return
        }

        if (message.type === "welcome") {
            document.querySelector(".mp-join-error")?.remove()
            const callback = this.initialCallback
            this.initialCallback = undefined
            const previousFaction = this.info?.factionId
            this.info = {
                room: message.room,
                factionId: message.factionId,
                name: message.name,
                map: message.map,
                seed: message.seed,
                players: message.players,
                maxPlayers: message.maxPlayers,
                started: message.started,
                matchFactions: message.matchFactions ?? message.players.map(player => player.factionId)
            }
            this.welcomed = true
            this.setStatus("online")
            this.applyServerConfigToUrl()
            this.startPing()
            this.notifyChange()
            callback?.()
            // A reconnect that landed in another faction needs a fresh game:
            // GameState and the camera are bound to the old faction.
            if (previousFaction !== undefined && previousFaction !== message.factionId) {
                window.location.reload()
                return
            }
            return
        }

        if (message.type === "players") {
            if (this.info) this.info.players = message.players
            this.notifyChange()
            return
        }

        if (message.type === "start") {
            if (this.info) {
                this.info.started = true
                this.info.matchFactions = message.factions
            }
            this.notifyChange()
        }

        if (message.type === "result") {
            if (this.info) this.info.started = false
            this.notifyChange()
        }

        if (message.type === "pong") {
            this.latency = Math.max(0, Date.now() - message.clientTime)
            this.notifyChange()
            return
        }

        if (message.type === "error") {
            this.setStatus("offline")
            const error = new Error(message.message)
            const callback = this.initialCallback
            this.initialCallback = undefined
            callback?.(error)
            showJoinError(this.room, error)
            return
        }

        for (const handler of this.messageHandlers) handler(message)
    }

    /** Makes the map / resource layout chosen by the server the one the game reads. */
    private applyServerConfigToUrl() {
        const url = new URL(window.location.href)
        url.searchParams.set("room", this.info.room)
        url.searchParams.set("map", this.info.map)
        url.searchParams.set("seed", String(this.info.seed))
        // A per-client layout would desync the players; the shared seed decides it.
        url.searchParams.delete("layout")
        window.history.replaceState(null, "", url.toString())
    }

    private startPing() {
        this.stopPing()
        const ping = () => {
            this.send({ type: "ping", clientTime: Date.now() })
        }
        ping()
        this.pingTimer = window.setInterval(ping, PING_INTERVAL_MS)
    }

    private stopPing() {
        if (this.pingTimer === undefined) return
        window.clearInterval(this.pingTimer)
        this.pingTimer = undefined
    }

    private setStatus(status: MultiplayerStatus) {
        if (this.status === status) return
        this.status = status
        this.notifyChange()
    }

    private notifyChange() {
        for (const handler of this.changeHandlers) handler(this)
    }

    send(message: object) {
        if (this.socket?.readyState !== WebSocket.OPEN) return false
        this.socket.send(JSON.stringify(message))
        return true
    }

    onMessage(handler: MessageHandler) {
        this.messageHandlers.add(handler)
        return () => this.messageHandlers.delete(handler)
    }

    onChange(handler: ChangeHandler) {
        this.changeHandlers.add(handler)
        handler(this)
        return () => this.changeHandlers.delete(handler)
    }

    destroy() {
        this.destroyed = true
        this.stopPing()
        if (this.reconnectTimer !== undefined) window.clearTimeout(this.reconnectTimer)
        this.socket?.close()
        this.socket = undefined
        this.messageHandlers.clear()
        this.changeHandlers.clear()
    }
}

let current: MultiplayerSession | undefined

export function getMultiplayerSession(): MultiplayerSession | undefined {
    return current
}

/** Connects when the page was opened through a room link, otherwise returns undefined. */
export async function initMultiplayer(): Promise<MultiplayerSession | undefined> {
    const room = getRoomFromUrl()
    if (!room) return undefined

    const session = new MultiplayerSession(room)
    current = session
    try {
        await session.connect()
        return session
    } catch (error) {
        showJoinError(room, error instanceof Error ? error : new Error(String(error)))
        return undefined
    }
}

/** A blocking message that explains why a room link did not turn into a game. */
function showJoinError(room: string, error: Error) {
    document.querySelector(".mp-join-error")?.remove()
    const overlay = document.createElement("div")
    overlay.className = "mp-join-error"
    overlay.style.cssText = [
        "position:fixed", "inset:0", "z-index:99999", "display:flex",
        "align-items:center", "justify-content:center", "padding:24px",
        "background:#160f0be8", "color:#f8eed9",
        "font:14px/1.5 'Segoe UI', Arial, sans-serif"
    ].join(";")
    const box = document.createElement("div")
    box.style.cssText = "max-width:34rem;padding:20px 24px;border:1px solid #b08450;border-radius:8px;background:#241a14"
    const title = document.createElement("h2")
    title.textContent = "Không vào được phòng " + room
    title.style.cssText = "margin:0 0 8px;font-size:18px"
    const detail = document.createElement("p")
    detail.textContent = error.message
    detail.style.cssText = "margin:0 0 6px;color:#e2c38f"
    const help = document.createElement("p")
    help.textContent = "Kiểm tra server multiplayer đã chạy chưa (npm run server), rồi thử lại."
    help.style.cssText = "margin:0 0 16px;color:#bfa27b"
    const retry = document.createElement("button")
    retry.textContent = "Thử lại"
    retry.style.cssText = "margin-right:8px;padding:7px 14px;font:inherit;color:#f8eed9;background:#60462d;border:1px solid #b08450;border-radius:4px;cursor:pointer"
    retry.onclick = () => window.location.reload()
    const solo = document.createElement("button")
    solo.textContent = "Chơi một mình"
    solo.style.cssText = "padding:7px 14px;font:inherit;color:#f8eed9;background:#3a2b20;border:1px solid #8c6c48;border-radius:4px;cursor:pointer"
    solo.onclick = () => {
        const url = new URL(window.location.href)
        url.searchParams.delete("room")
        url.searchParams.delete("map")
        url.searchParams.delete("seed")
        url.searchParams.delete("layout")
        window.location.href = url.toString()
    }
    box.append(title, detail, help, retry, solo)
    overlay.append(box)
    document.body.append(overlay)
}
