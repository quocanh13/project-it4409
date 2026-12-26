import * as Phaser from "phaser"
import type { GameScene } from "../scenes/GameScene"
import { Entity } from "../entities/Entity"
import { Unit } from "../entities/units/Unit"
import { Building } from "../entities/buildings/Building"
import type { UnitType } from "../types/units"
import type { PlaceableBuildingType } from "../configs/buildable"
import { MAP_NAMES } from "../configs/maps"
import { REFUSALS } from "../configs/refusals"
import { MatchLobby } from "../ui/MatchLobby"
import { setReplayLink } from "../ui/MatchResult"
import {
    Bundle, Command, getOnlineRoom, LobbyMessage, NetClient, percentile, RefusedMessage, serverUrl, ServerMessage, StartMessage,
    TurnSource
} from "./NetClient"
import * as deterministic from "./deterministic"
import { addOrder } from "./orders"

export { getOnlineRoom }

/**
 * Online play, lockstep (see NetClient): this page runs the whole match, with the game's own code, as every
 * other player's page does. It sends what its player does for a turn `delay` turns ahead, and plays a turn
 * only once the server says every player has its commands ("go"). The match's steps are fixed
 * (TICK_MS), its random numbers and timers come from the server's seed (see deterministic.ts), and entities
 * are numbered in the order they are made: the same everywhere. Every HASH_EVERY turns the page sends a
 * digest of the match; the server warns when two pages differ.
 *
 * The page draws at the screen's rate; the match runs at 60 steps a second, as the server's "go"s come (the
 * server keeps the time and waits for nobody, see server/src/main.ts). A page that is behind (a slow connection)
 * goes faster for a moment to be on time again. A page that comes in late, or back after losing the
 * connection, plays the match from the start as fast as it can until it is up to date.
 */

/** One step of the match (ms): the physics' own. */
export const TICK_MS = 1000 / 60
export const TICKS_PER_TURN = 6
/** The match's clock when it starts: every page has it, whatever its own clock says. */
const START_TIME = 1_000_000
const HASH_EVERY = 10, HASH_MIN_MS = 250
/** At most one acknowledgement per this many ms: after the page was frozen (a hidden tab, a slow step), the
 * bundles that came meanwhile are acknowledged with one message, not one each (a flood for the server). */
const ACK_MIN_MS = 50
/** The server says "go" at most 2 turns before a turn's time: a page with more turns ready than this is behind,
 * and plays faster; with more than CATCHING_UP_TURNS it is far behind (it came in late) and plays all it can. */
const ON_TIME_TURNS = 3, CATCHING_UP_TURNS = 20
/** A page that was behind plays faster until it has no more turns ready than a page on time. */
const CAUGHT_UP_TURNS = 2
/** At most this many steps in a frame to catch up with the clock; more, and the clock waits instead. */
const MAX_STEPS_PER_FRAME = 3
/** Behind the clock by more than this many steps, the clock waits for the match. */
const MAX_LAG_STEPS = 60
/** A page far behind (it came in late) plays this long (ms) per frame: it shows the match at about 10 frames
 * a second until it is up to date. */
const CATCH_UP_MS = 90
const MAX_COMMANDS_PER_TURN = 20
const MAX_UNITS = 200
/** How long (ms) a refusal stays on screen. */
const MESSAGE_SHOWN_MS = 4000
const COLOURS_VI = ["xanh dương", "đỏ", "vàng", "tím"]

/** What the scene does for the match. */
export interface MatchHooks {
    /** Makes the match's entities, for layout `layout` of the map, at the match's time `time`. */
    createMatch(layout: number, time: number): void
    /** Shows the player's own base. */
    showPlayer(player: number): void
    /** What is done every frame and is no part of the match: camera, HUD, effects. */
    frameUpdate(time: number, delta: number): void
    /** The players still standing once the match is decided, null before (see GameScene.decidedWinners). */
    decidedWinners(players: readonly number[]): number[] | null
}

export class OnlineGame {
    readonly net: TurnSource
    /** The turns come from a recorded match (see ReplaySource): this page only watches. */
    private readonly replay: boolean
    private you = 0
    /** The players of the match (1 to 4), from its start. */
    private matchPlayers: readonly number[] = []
    private delay = 3
    private started = false
    /** Steps played; the turn is tick / TICKS_PER_TURN. */
    private tick = 0
    /** The page's clock (performance.now) when step 0 would have been played, moved on while the match waits. */
    private clockStart = 0
    /** Behind the server's time, and playing faster until it is back on it (see CAUGHT_UP_TURNS). */
    private late = false
    private bundles = new Map<number, Bundle>()
    /** The last turn whose bundle came, and the last one every player has. */
    private lastBundle = -1
    private go = -1
    private queue: Command[] = []
    private hashedAt = 0
    /** This page has reported the end of the match ("over"). */
    private reported = false
    /** The match's id in the database once the server saved it. */
    savedId?: number
    /** The newest bundle to acknowledge, when the last acknowledgement went, and the one waiting (see ack). */
    private ackTo = -1
    private ackedAt = 0
    private ackTimer?: number
    /** The next turn this page sends its commands for; none while it catches up (it came in late). */
    private nextSend?: number
    /** When each turn's commands were sent, and how long (ms) until the turn had its "go": the time an order
     * takes to be known by every page. */
    private sentAt = new Map<number, number>()
    readonly confirm: number[] = []
    /** (time, turn) a few seconds back: how fast the match goes, against the 10 turns a second it should. */
    private pace: [number, number][] = []
    private entities = new Map<number, Entity>()
    private ids = new WeakMap<object, number>()
    private nextId = 1
    /** The lobby, until the match starts. */
    private lobby?: MatchLobby
    /** The page is opening another map (the room's): it shows nothing more. */
    private leaving = false
    /** The players the server says are behind (a slow connection or computer): only they are late. */
    private lagging: number[] = []
    private desync?: number
    private message?: { text: string, at: number }
    private overlay: HTMLDivElement
    private refresh: number
    private ticker?: Worker
    private status = "Đang kết nối tới server..."
    private stepMs = 0
    private bytesAt = performance.now()
    private lastFrame = performance.now()

    constructor(private scene: GameScene, readonly room: string, private mapName: string, private hooks: MatchHooks, source?: TurnSource) {
        const layout = new URLSearchParams(window.location.search).get("layout")
        const token = sessionStorage.getItem(this.tokenKey) ?? ""
        // A replay plays its recorded turns instead of the server's (see ReplaySource).
        this.replay = source !== undefined
        this.net = source ?? new NetClient(serverUrl({ room, map: mapName, v: __GAME_VERSION__, ...(layout ? { layout } : {}), ...(token ? { token } : {}) }))
        this.net.onMessage = message => this.receive(message)
        this.net.onClose = reason => this.lost(reason)

        this.overlay = document.createElement("div")
        this.overlay.dataset.gameUi = "online"
        Object.assign(this.overlay.style, {
            position: "fixed", top: "84px", right: "8px", zIndex: "1000", padding: "8px 10px", minWidth: "240px",
            background: "rgba(20, 24, 33, 0.85)", color: "#e8e8e8", font: "12px/1.5 system-ui, sans-serif",
            borderRadius: "6px", whiteSpace: "pre-line"
        })
        this.overlay.append(document.createElement("div"))
        document.body.appendChild(this.overlay)
        this.refresh = window.setInterval(() => this.drawOverlay(), 250)

        this.installDriver()
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.net.close()
            window.clearInterval(this.refresh)
            this.ticker?.terminate()
            this.overlay.remove()
            this.lobby?.destroy()
        })
    }

    private get tokenKey() {
        return `online-token:${this.room}`
    }

    /** The player of this page (1 to 4), 0 before the match. */
    /** The players of the match, empty before it starts. */
    get players(): readonly number[] {
        return this.matchPlayers
    }

    /** This page plays a recorded match (a replay), as a spectator. */
    get replaying(): boolean {
        return this.replay
    }

    /** The turn being played. */
    get currentTurn(): number {
        return this.turn
    }

    get factionId() {
        return this.you
    }

    // ---------------------------------------------------------------- entities
    /** Every entity gets an id when it is made: in the match's order, so the same on every page. */
    register(entity: Entity) {
        if (this.ids.has(entity) || !deterministic.inSimulation()) return
        const id = this.nextId++
        this.ids.set(entity, id)
        this.entities.set(id, entity)
        entity.once(Phaser.GameObjects.Events.DESTROY, () => this.entities.delete(id))
    }

    // ---------------------------------------------------------------- what the player does
    move(units: Unit[], x: number, y: number) {
        const ids = this.idsOf(units)
        if (ids.length) this.order({ type: "move", units: ids, x: Math.round(x), y: Math.round(y) })
    }

    /** Selected units clicked on an entity: each of them uses it, as offline (attack, gather, heal, board...). */
    target(units: Unit[], entity: Entity) {
        const ids = this.idsOf(units), target = this.ids.get(entity)
        if (ids.length && target !== undefined) this.order({ type: "target", units: ids, target })
    }

    /** A building with its feet on (x, y). */
    build(type: PlaceableBuildingType, x: number, y: number) {
        this.order({ type: "build", building: type, x: Math.round(x), y: Math.round(y) })
    }

    train(building: Building, unitType: string) {
        const id = this.ids.get(building)
        if (id !== undefined) this.order({ type: "train", building: id, unit: unitType })
    }

    private order(command: Command) {
        if (this.started) addOrder(this.queue, command)
    }

    private idsOf(units: Unit[]): number[] {
        return units.map(unit => this.ids.get(unit)).filter((id): id is number => id !== undefined).slice(0, MAX_UNITS)
    }

    // ---------------------------------------------------------------- the server
    private receive(message: ServerMessage) {
        switch (message.t) {
            case "lobby": return this.showLobby(message as unknown as LobbyMessage)
            case "refused": {
                const refused = message as unknown as RefusedMessage
                const text = refused.reason === "NOT_READY" ? `Người chơi ${refused.players?.join(", ")} chưa sẵn sàng`
                    : REFUSALS[refused.reason] ?? refused.reason
                this.lobby ? this.lobby.showError(text) : this.show(text)
                return
            }
            case "start": return this.start(message as unknown as StartMessage)
            case "b": {
                const n = message.n as number
                if (message.c) this.bundles.set(n, message.c as Bundle)
                this.lastBundle = Math.max(this.lastBundle, n)
                // The server says "go" once every player has the bundle.
                this.ack(n)
                return
            }
            case "g": {
                const n = message.n as number
                const sent = this.sentAt.get(n)
                if (sent !== undefined) {
                    this.confirm.push(performance.now() - sent)
                    if (this.confirm.length > 100) this.confirm.shift()
                    this.sentAt.delete(n)
                }
                this.go = Math.max(this.go, n)
                return
            }
            case "w": this.lagging = message.p as number[]; return
            case "desync": this.desync = message.n as number; return
            // The server measures the ping: answered at once, not with the turns.
            case "sp": this.net.send({ t: "sp", at: message.at }); return
            // The server changes the input delay to the players' connections. Longer: this page sends for
            // more turns at once; shorter: it sends nothing until its turns are that far ahead again.
            case "delay": this.delay = message.d as number; return
            case "info": this.status = String(message.text); return
            case "joined": return this.show(`Người chơi ${message.p} vào phòng`)
            case "left": return this.show(`Người chơi ${message.p} rời phòng`)
            case "saved": this.savedId = message.id as number; setReplayLink(this.savedId); return
        }
    }

    private showLobby(message: LobbyMessage) {
        if (this.started || this.leaving) return
        sessionStorage.setItem(this.tokenKey, message.token)
        this.you = message.you
        // The host chose another map: open it (the page comes back as the same player, with its token).
        if (message.map !== this.mapName && MAP_NAMES.includes(message.map)) return this.openMap(message.map)
        this.lobby ??= new MatchLobby({
            ready: ready => this.net.send({ t: "ready", ready }),
            start: () => this.net.send({ t: "start" }),
            map: map => this.net.send({ t: "map", map })
        })
        this.lobby.update(message)
        this.status = `Phòng ${message.room} · bạn là người chơi ${this.you} (${COLOURS_VI[this.you - 1] ?? ""})`
        this.drawOverlay()
    }

    /** The room plays another map than this page loaded: open that one. */
    private openMap(map: string) {
        this.leaving = true
        this.lobby?.destroy()
        this.lobby = undefined
        this.status = "Đang mở bản đồ của phòng..."
        window.location.search = `?map=${encodeURIComponent(map)}&online=${encodeURIComponent(this.room)}`
    }

    private start(message: StartMessage) {
        if (this.started || this.leaving) return
        if (!this.replay) sessionStorage.setItem(this.tokenKey, message.token)
        if (message.map !== this.mapName) return this.openMap(message.map)
        this.you = message.you
        this.matchPlayers = message.players
        this.delay = message.delay
        this.lobby?.destroy()
        this.lobby = undefined
        for (const [n, bundle] of message.turns ?? []) this.bundles.set(n, bundle)
        this.go = message.go ?? -1
        if (!message.turns) this.nextSend = message.delay
        this.lastBundle = Math.max(this.lastBundle, message.published ?? this.go)
        deterministic.install(message.seed, run => {
            const faction = this.scene.activeFactionId
            return () => this.scene.withFaction(faction, run)
        })
        deterministic.setSimulationTime(START_TIME)
        deterministic.simulate(() => this.scene.withFaction(0, () => this.hooks.createMatch(message.layout, START_TIME)))
        // The physics may have a part of a step left from before the match.
        ;(this.scene.physics.world as unknown as { _elapsed: number })._elapsed = 0
        this.scene.activeFactionId = this.you
        this.hooks.showPlayer(this.you)
        this.started = true
        this.clockStart = performance.now()
        this.status = `Online · phòng ${message.room} · bạn là người chơi ${this.you} (${COLOURS_VI[this.you - 1] ?? ""})`
    }

    private lost(reason: string) {
        if (this.leaving) return
        if (reason === "replaced") {
            this.status = "Bạn đã vào phòng này ở tab khác."
            this.lobby?.showError(this.status)
            this.drawOverlay()
            return
        }
        this.status = `Mất kết nối (${reason}). Đang vào lại...`
        this.lobby?.showError(`Mất kết nối (${reason}). Tải lại trang để vào lại.`)
        this.drawOverlay()
        // Back as the same player: the page plays the match again from the start (see the top).
        if (this.started) window.setTimeout(() => window.location.reload(), 2000)
    }

    // ---------------------------------------------------------------- the match
    private get turn() {
        return Math.floor(this.tick / TICKS_PER_TURN)
    }

    /** A step can be played: its turn has a "go" (only the first step of a turn waits for it). */
    private canStep(): boolean {
        return this.started && (this.tick % TICKS_PER_TURN !== 0 || this.turn <= this.go)
    }

    private step() {
        const time = START_TIME + this.tick * TICK_MS
        deterministic.setSimulationTime(time)
        deterministic.simulate(() => this.scene.withFaction(0, () => {
            if (this.tick % TICKS_PER_TURN === 0) this.beginTurn(this.turn)
            deterministic.runTimers()
            this.scene.game.scene.update(time, TICK_MS)
        }))
        this.tick++
    }

    /** Sends this page's commands for a turn ahead, then plays the commands of this turn. */
    private beginTurn(turn: number) {
        // Not more often than that while it catches up, or the server would take it for a flood.
        if (turn % HASH_EVERY === 0 && performance.now() - this.hashedAt > HASH_MIN_MS) {
            this.hashedAt = performance.now()
            this.send({ t: "h", n: turn, h: this.digest() })
        }
        // The end of the match, decided in the simulation at the same turn on every page (see spec §4).
        if (!this.reported && turn > 0 && turn % HASH_EVERY === 0) {
            const winners = this.hooks.decidedWinners(this.matchPlayers)
            if (winners) {
                this.reported = true
                this.send({ t: "over", n: turn, winners, h: this.digest() })
            }
        }
        // A page that came in late sends once it has caught up, for a turn the server has not closed yet,
        // and from then on for every turn.
        const target = turn + this.delay
        if (this.nextSend === undefined && this.go - turn <= ON_TIME_TURNS) this.nextSend = Math.max(target, this.lastBundle + 2)
        // The server has closed the turns up to lastBundle: a page that catches up after it was frozen does not
        // send for each of them (a flood), its queued commands go with the first turn still open.
        if (this.nextSend !== undefined && this.nextSend <= this.lastBundle) this.nextSend = this.lastBundle + 1
        // The turn this page would send for is closed already (it is a little late): what its player ordered goes
        // with the first turn still open, or it would wait until the page is on time.
        const open = this.lastBundle + 1
        const until = this.queue.length && this.nextSend === open ? Math.max(target, open) : target
        while (this.nextSend !== undefined && this.nextSend <= until)
        {
            this.sentAt.set(this.nextSend, performance.now())
            this.send({ t: "s", n: this.nextSend++, c: this.queue.splice(0, MAX_COMMANDS_PER_TURN) })
        }
        const bundle = this.bundles.get(turn)
        this.bundles.delete(turn)
        for (const [player, command] of bundle ?? []) {
            const reason = this.scene.withFaction(player, () => this.run(player, command))
            if (reason !== "OK" && player === this.you && REFUSALS[reason]) this.show(REFUSALS[reason])
        }
    }

    /** Acknowledges the bundles up to `n` (the server keeps the highest): at once, or with the next message
     * when one went less than ACK_MIN_MS ago. */
    private ack(n: number) {
        this.ackTo = Math.max(this.ackTo, n)
        if (this.ackTimer !== undefined) return
        const wait = ACK_MIN_MS - (performance.now() - this.ackedAt)
        if (wait <= 0) return this.flushAck()
        this.ackTimer = window.setTimeout(() => this.flushAck(), wait)
    }

    private flushAck() {
        this.ackTimer = undefined
        this.ackedAt = performance.now()
        this.send({ t: "a", n: this.ackTo })
    }

    /** Sends from inside the match: what sending does (a browser extension, a WebSocket library) must not draw
     * the match's random numbers or start its timers. */
    private send(message: object) {
        deterministic.outsideSimulation(() => this.net.send(message))
    }

    /** Carries out a command of a player as the offline game does for its player; "OK" or why not. */
    private run(player: number, command: Command): string {
        const scene = this.scene
        const own = (ids: number[]) => ids.map(id => this.entities.get(id))
            .filter((entity): entity is Unit => entity instanceof Unit && entity.active && entity.factionId === player)
        switch (command.type) {
            case "move": {
                const units = own(command.units)
                if (units.length) scene.gameController.executeMove(units, command.x, command.y)
                return "OK"
            }
            case "target": {
                const target = this.entities.get(command.target)
                if (!target?.active) return "NO_TARGET"
                // As a left click on an entity with units selected: each of them uses it.
                for (const unit of own(command.units)) if (unit !== target) unit.orderTarget(target)
                return "OK"
            }
            case "train": {
                const building = this.entities.get(command.building)
                if (!(building instanceof Building) || !building.active || building.factionId !== player) return "NOT_OWNER"
                return building.trainUnit(command.unit as UnitType)
            }
            case "build":
                return scene.gameController.placeBuilding(command.building as PlaceableBuildingType, command.x, command.y, player)
        }
        return "BAD"
    }

    /** What the match is now, in a few characters: where everything is, its HP, the factions' resources. */
    private digest(): string {
        let hash = 0x811c9dc5
        const add = (value: number | string) => {
            const text = String(value)
            for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
            hash = Math.imul(hash ^ 0x2c, 0x01000193)
        }
        for (const [id, entity] of this.entities) {
            if (!entity.active) continue
            add(id); add(entity.x); add(entity.y); add(entity.getHp())
        }
        for (const state of this.scene.factionGameStates) {
            if (state) { add(state.gold); add(state.wood); add(state.meat) }
        }
        add(deterministic.timersDigest())
        add(this.nextId)
        return (hash >>> 0).toString(36)
    }

    // ---------------------------------------------------------------- every frame
    /** The game's own loop calls this instead of its step: the match steps as above, the screen every frame. */
    private installDriver() {
        const game = this.scene.game
        game.loop.callback = (time: number, delta: number) => this.frame(time, delta, true)
        // A page in the background gets no frames, but the others wait for it: a worker's timer keeps it playing.
        try {
            const code = "setInterval(() => postMessage(0), 20)"
            this.ticker = new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })))
            this.ticker.onmessage = () => { if (document.hidden) this.frame(performance.now(), 20, false) }
        } catch { /* no worker: the match waits while the page is hidden */ }
    }

    private frame(time: number, delta: number, draw: boolean) {
        const game = this.scene.game
        const destroying = game as unknown as { pendingDestroy: boolean, runDestroy(): void }
        if (destroying.pendingDestroy) { destroying.runDestroy(); return }
        const now = performance.now()
        const frameMs = Math.min(now - this.lastFrame, 250)
        this.lastFrame = now
        if (this.started) {
            const begin = now
            const behind = this.go - this.turn
            // Far behind (came in late): play as much as there is time for in this frame.
            const catchingUp = behind > CATCHING_UP_TURNS
            // Up to twice the time since the last frame: frames may be long (a slow computer, or a page in the
            // background, which gets one every 20 ms).
            const maxSteps = Math.max(MAX_STEPS_PER_FRAME, Math.ceil(2 * frameMs / TICK_MS))
            let due = Math.floor((now - this.clockStart) / TICK_MS) - this.tick
            // Behind the server's time (it says "go" at most 2 turns early): play a little faster.
            if (behind > ON_TIME_TURNS) this.late = true
            else if (behind <= CAUGHT_UP_TURNS) this.late = false
            const hurry = this.late
            if (hurry) due = Math.max(due, maxSteps)
            let steps = 0
            while (this.canStep()) {
                if (catchingUp ? performance.now() - begin > CATCH_UP_MS : due <= 0 || steps >= maxSteps) break
                this.step()
                steps++
                due--
            }
            if (steps) this.stepMs = this.stepMs * 0.9 + (performance.now() - begin) / steps * 0.1
            // After a short wait the match goes a little faster until it is back on time; after a long one (or
            // while it catches up) the clock waits instead.
            const clockStart = now - this.tick * TICK_MS
            if (catchingUp || due > MAX_LAG_STEPS) this.clockStart = clockStart
            // The faster steps were ahead of the clock, which was late: it goes on from them. Otherwise the page would
            // wait for it until it is behind again, and so stay late, in jerks, for the rest of the match.
            else if (hurry) this.clockStart = Math.min(this.clockStart, clockStart)
        }
        else {
            // Before the match only the map is there: the scene runs on the page's own clock.
            game.scene.update(time, delta)
        }
        deterministic.outsideSimulation(() => this.scene.withFaction(this.you, () => this.hooks.frameUpdate(time, delta)))
        if (draw) this.draw(time, delta)
    }

    /** The drawing half of Phaser's Game.step. */
    private draw(time: number, delta: number) {
        const game = this.scene.game
        const events = game.events
        events.emit(Phaser.Core.Events.PRE_STEP, time, delta)
        events.emit(Phaser.Core.Events.STEP, time, delta)
        events.emit(Phaser.Core.Events.POST_STEP, time, delta)
        const renderer = game.renderer
        renderer.preRender()
        events.emit(Phaser.Core.Events.PRE_RENDER, renderer, time, delta)
        game.scene.render(renderer)
        renderer.postRender()
        events.emit(Phaser.Core.Events.POST_RENDER, renderer, time, delta)
    }

    // ---------------------------------------------------------------- the overlay
    private show(text: string) {
        this.message = { text, at: performance.now() }
    }

    private drawOverlay() {
        const now = performance.now()
        const seconds = (now - this.bytesAt) / 1000
        const down = (this.net.bytesIn / 1024 / Math.max(seconds, 0.001)).toFixed(1)
        const up = (this.net.bytesOut / 1024 / Math.max(seconds, 0.001)).toFixed(1)
        this.net.bytesIn = 0; this.net.bytesOut = 0; this.bytesAt = now
        const lines = [this.status]
        const ping = `Ping: ${percentile(this.net.ping, 0.5)} ms (95%: ${percentile(this.net.ping, 0.95)} ms)`
        lines.push(ping)
        // In the lobby its own screen says it all.
        this.overlay.style.display = this.lobby || this.replay ? "none" : "block"
        this.lobby?.setPing(ping)
        if (this.started) {
            const behind = this.go - this.turn
            lines.push(`Độ trễ lệnh: ${Math.round(this.delay * TICKS_PER_TURN * TICK_MS)} ms · lượt ${this.turn}`)
            lines.push(`Lệnh → mọi máy xác nhận: ${percentile(this.confirm, 0.5)} ms (95%: ${percentile(this.confirm, 0.95)} ms)`)
            this.pace.push([now, this.tick])
            while (this.pace.length > 1 && now - this.pace[0][0] > 5000) this.pace.shift()
            const [since, ticks] = this.pace[0]
            if (now - since > 1000) lines.push(`Tốc độ trận: ${Math.round((this.tick - ticks) * TICK_MS / (now - since) * 100)}%`)
            lines.push(`Mạng: ↓ ${down} KB/s ↑ ${up} KB/s · mô phỏng ${this.stepMs.toFixed(1)} ms/bước`)
            if (behind > CATCHING_UP_TURNS) lines.push(`Đang chạy lại trận cho kịp... còn ${behind} lượt`)
            else if (this.lagging.includes(this.you)) lines.push("📶 Mạng của bạn đang chậm: đang đuổi kịp trận...")
            const others = this.lagging.filter(p => p !== this.you)
            if (others.length) lines.push(`📶 Người chơi ${others.join(", ")} đang mạng chậm (chỉ họ bị trễ)`)
        }
        if (this.desync !== undefined) lines.push(`⚠ Trận đã lệch giữa các máy từ lượt ${this.desync}`)
        if (this.message && now - this.message.at < MESSAGE_SHOWN_MS) lines.push(`⚠ ${this.message.text}`)
        ;(this.overlay.firstChild as HTMLDivElement).textContent = lines.join("\n")
    }
}
