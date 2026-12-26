import './frames.css'
import './replay.css'
import { element, formatDuration } from './dom'
import { TURNS_PER_S, type ReplaySource } from '../network/ReplaySource'

const SPEEDS = [1, 2, 4, 8]
const clock = (turn: number) => formatDuration(turn / TURNS_PER_S * 1000)

/**
 * The bar at the bottom of a replay: play/pause, speed, where it is (going forward moves on; going back opens
 * the replay again from there, ?t=), the speed it really plays at (the computer may not keep up), and at the
 * end who won and whether it came to the same match as the real one. The viewer is no player: the end is a
 * neutral banner, never the victory or defeat screen.
 */
export class ReplayControls {
    private root = element('div', 'replay-controls')
    private playButton = element('button', 'replay-button')
    private progress = element('input', 'replay-progress')
    private time = element('span', 'replay-time')
    private actual = element('span', 'replay-actual')
    private verdict = element('p', 'replay-verdict')
    private banner = element('div', 'replay-end')
    private speeds: HTMLButtonElement[] = []
    private samples: [number, number][] = []
    /** The end has been shown (the page's report, or what drawing found when the replay ran past its last turn). */
    private ended = false

    constructor(private source: ReplaySource, private currentTurn: () => number) {
        this.root.dataset.gameUi = 'replay'
        // A viewer has no resources or buildings to place (replay.css hides them).
        document.body.classList.add('replay-mode')
        this.root.setAttribute('role', 'toolbar')
        this.root.setAttribute('aria-label', 'Điều khiển replay')
        this.playButton.type = 'button'
        this.playButton.onclick = () => { source.paused = !source.paused; this.draw() }
        for (const speed of SPEEDS) {
            const button = element('button', 'replay-button replay-speed', `x${speed}`)
            button.type = 'button'
            button.onclick = () => { source.speed = speed; this.draw() }
            this.speeds.push(button)
        }
        const speeds = element('div', 'replay-speeds')
        speeds.append(...this.speeds)
        this.progress.type = 'range'
        this.progress.min = '0'
        this.progress.max = String(source.end)
        this.progress.setAttribute('aria-label', 'Vị trí trong trận')
        this.progress.onchange = () => {
            const turn = Number(this.progress.value)
            if (turn >= this.currentTurn()) return source.seek(turn)
            const url = new URL(window.location.href)
            url.searchParams.set('t', String(turn))
            window.location.href = url.toString()
        }
        const back = element('a', 'replay-button', 'Về lịch sử')
        back.href = '?history'
        this.verdict.setAttribute('role', 'status')
        this.verdict.hidden = true
        this.banner.setAttribute('role', 'status')
        this.banner.hidden = true
        // Exact only on the same code: an older version of the game may play the commands otherwise.
        source.onVerdict = (exact, winners) => this.showEnd(exact && source.data.gameVersion === __GAME_VERSION__, winners)
        this.root.append(this.banner, this.playButton, speeds, this.progress, this.time, this.actual, back, this.verdict)
        document.body.append(this.root)
        // The bar's height (and its margin) is what the minimap must stay above, whatever the width makes of the bar.
        new ResizeObserver(() => document.documentElement.style.setProperty('--bottom-bar', `${this.root.offsetHeight + 14}px`))
            .observe(this.root)
        window.setInterval(() => this.draw(), 250)
        this.draw()
    }

    /** `winners` null: the replay ran past its last turn without the page deciding the match (it played otherwise
     * than the real one), so nobody can be named. */
    private showEnd(exact: boolean, winners: number[] | null) {
        this.ended = true
        this.verdict.hidden = false
        this.verdict.dataset.exact = String(exact)
        this.verdict.textContent = exact ? '✓ Replay khớp đúng trận gốc.' : '⚠ Replay từ phiên bản cũ, có thể không chính xác.'
        const names = (winners ?? []).map(slot => this.source.data.names[slot] ?? `Người chơi ${slot}`)
        this.banner.replaceChildren(
            element('strong', undefined, 'Trận đã kết thúc'),
            element('span', undefined, !winners ? 'Không xác định được người thắng'
                : names.length ? `Người thắng: ${names.join(', ')}` : 'Không có người thắng'))
        this.banner.hidden = false
    }

    private draw() {
        // The page plays one turn past the last one, and decides the end at the start of the last (it reports then):
        // past it with no end, the replay did not come to the real match's end.
        if (!this.ended && this.currentTurn() > this.source.end) this.showEnd(false, null)
        const turn = Math.min(this.currentTurn(), this.source.end), now = performance.now()
        this.playButton.textContent = this.source.paused ? 'Phát' : 'Tạm dừng'
        for (const [index, button] of this.speeds.entries()) button.setAttribute('aria-pressed', String(SPEEDS[index] === this.source.speed))
        if (document.activeElement !== this.progress) this.progress.value = String(turn)
        this.time.textContent = `${clock(turn)} / ${clock(this.source.end)} · lượt ${turn}/${this.source.end}`
        this.samples.push([now, turn])
        while (this.samples.length > 1 && now - this.samples[0][0] > 2000) this.samples.shift()
        const [since, from] = this.samples[0]
        this.actual.textContent = now - since > 500 ? `Tốc độ thật x${((turn - from) / TURNS_PER_S / ((now - since) / 1000)).toFixed(1)}` : ''
    }
}
