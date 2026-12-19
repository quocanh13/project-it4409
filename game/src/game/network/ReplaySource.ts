import type { ServerMessage, TurnSource } from './NetClient'
import { TICK_MS, TICKS_PER_TURN } from './OnlineGame'
import type { ReplayData } from './replay'

/** Turns a second at x1, as the server plays them (10): derived from the page's own tick rate. */
export const TURNS_PER_S = 1000 / (TICK_MS * TICKS_PER_TURN)

/**
 * A recorded match played back by OnlineGame as if from the server: "start" with every turn's commands at
 * once, then each turn's "go" as its own clock comes to it, `speed` times as fast, stopped while `paused`.
 * Going forward only moves the clock on (the page catches up, as a late player does). The page's own report
 * of the end ("over") tells whether the replay came to the same match as the real one, and who won.
 */
export class ReplaySource implements TurnSource {
    readonly ping: number[] = []
    bytesIn = 0
    bytesOut = 0
    onMessage?: (message: ServerMessage) => void
    onClose?: (reason: string) => void
    /** Told once, at the end: true when the replay's digest is the match's, and who still stood (the winners). */
    onVerdict?: (exact: boolean, winners: number[]) => void
    speed = 1
    paused = false
    private clock: number
    private go = -1
    private last = performance.now()
    private timer?: number

    constructor(readonly data: ReplayData, startAt = 0) {
        this.clock = Math.min(startAt, data.end)
        // Once OnlineGame listens: it sets onMessage right after making this.
        window.setTimeout(() => {
            this.onMessage?.({
                t: 'start', you: 0, room: 'replay', map: data.map, layout: data.layout, seed: data.seed, players: data.players,
                delay: 3, token: '', turns: data.turns, go: -1, published: data.end
            })
            this.last = performance.now()
            this.timer = window.setInterval(() => this.tick(), 50)
        }, 0)
    }

    get end(): number {
        return this.data.end
    }

    /** Forward only: going back needs the match played again from the start (see ReplayControls). */
    seek(turn: number) {
        this.clock = Math.max(this.clock, Math.min(turn, this.data.end))
    }

    private tick() {
        const now = performance.now()
        if (!this.paused) this.clock = Math.min(this.data.end, this.clock + (now - this.last) / 1000 * TURNS_PER_S * this.speed)
        this.last = now
        const go = Math.floor(this.clock)
        if (go > this.go) {
            this.go = go
            this.onMessage?.({ t: 'g', n: go })
        }
    }

    /** What the page would send the server: only its report of the end matters here. */
    send(message: object) {
        const report = message as { t?: string, h?: string, winners?: number[] }
        if (report.t === 'over') this.onVerdict?.(report.h === this.data.finalHash, report.winners ?? [])
    }

    close() {
        window.clearInterval(this.timer)
    }
}
