import './lobby.css'
import { getMapNames, getMapSize, MAP_STYLES } from '../configs/maps'

/** What the lobby shows: the room as the server last told it (see LobbyMessage in NetClient). */
export interface LobbyState {
    room: string
    map: string
    you: number
    host: number
    players: number[]
    ready: number[]
    maxPlayers: number
}

/** What the lobby's buttons ask the server for. */
export interface LobbyActions {
    ready(ready: boolean): void
    start(): void
    map(name: string): void
}

const AVATARS = import.meta.env.BASE_URL + 'assets/ui elements/ui elements/human avatars/'
const COLOURS = [
    { key: 'blue', name: 'Xanh dương' },
    { key: 'red', name: 'Đỏ' },
    { key: 'yellow', name: 'Vàng' },
    { key: 'purple', name: 'Tím' }
]
/** How long (ms) a refusal stays on screen. */
const ERROR_SHOWN_MS = 4000

/** "Đất liền 3 · 144×144" for ngaunhien3. */
export function mapLabel(name: string): string {
    const size = getMapSize(name)
    const style = MAP_STYLES.find(entry => name.startsWith(entry.prefix))
    if (!style) return name
    const number = name.slice(style.prefix.length).replace(/_\d+$/, '')
    return `${style.label} ${number} · ${size}×${size}`
}

const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) => {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined) node.textContent = text
    return node
}

/**
 * The online lobby, over the map until the match starts: who is in the room and who is ready, the map, and a
 * link to invite others. The host chooses the map and starts the match once every other player is ready; the
 * others say they are ready. The server decides (see server/src/main.ts): this only shows what it says and
 * asks it.
 */
export class MatchLobby {
    private root = element('section', 'match-lobby')
    private title = element('h1', 'match-lobby-title')
    private mapText = element('p', 'match-lobby-map')
    private slots = element('ol', 'match-lobby-slots')
    private settings = element('label', 'match-lobby-settings')
    private mapSelect = element('select', 'match-lobby-select')
    private inviteInput = element('input', 'match-lobby-invite-link')
    private copyButton = element('button', 'match-lobby-button match-lobby-button-quiet', 'Sao chép link mời')
    private note = element('p', 'match-lobby-note')
    private error = element('p', 'match-lobby-error')
    private action = element('button', 'match-lobby-button match-lobby-button-primary')
    private ping = element('p', 'match-lobby-ping')
    private state?: LobbyState
    private errorTimer?: number
    private copiedTimer?: number

    constructor(private actions: LobbyActions) {
        this.root.dataset.gameUi = 'lobby'
        this.root.setAttribute('role', 'dialog')
        this.root.setAttribute('aria-modal', 'true')
        this.root.setAttribute('aria-labelledby', 'match-lobby-title')
        this.title.id = 'match-lobby-title'

        const card = element('div', 'match-lobby-card')
        const header = element('header', 'match-lobby-header')
        header.append(element('p', 'match-lobby-kicker', 'Phòng chờ'), this.title, this.mapText)

        this.settings.append(element('span', 'match-lobby-label', 'Bản đồ'), this.mapSelect)
        for (const size of [400, 144] as const) {
            const group = element('optgroup')
            group.label = size === 400 ? `Bản đồ lớn ${size}×${size}` : `Bản đồ nhỏ ${size}×${size}`
            for (const name of getMapNames(size)) {
                const option = element('option', undefined, mapLabel(name))
                option.value = name
                group.append(option)
            }
            this.mapSelect.append(group)
        }
        this.mapSelect.onchange = () => this.actions.map(this.mapSelect.value)

        const invite = element('div', 'match-lobby-invite')
        this.inviteInput.readOnly = true
        this.inviteInput.setAttribute('aria-label', 'Link mời vào phòng')
        this.inviteInput.onfocus = () => this.inviteInput.select()
        this.copyButton.type = 'button'
        this.copyButton.onclick = () => this.copyInvite()
        invite.append(this.inviteInput, this.copyButton)

        this.note.setAttribute('aria-live', 'polite')
        this.error.setAttribute('role', 'alert')
        this.error.hidden = true
        this.action.type = 'button'
        this.action.onclick = () => this.act()

        const footer = element('div', 'match-lobby-footer')
        footer.append(this.ping, this.action)
        card.append(header, this.slots, this.settings, invite, this.note, this.error, footer)
        this.root.append(card)
        document.body.append(this.root)
    }

    update(state: LobbyState) {
        this.state = state
        const isHost = state.you === state.host
        this.title.textContent = `Phòng ${state.room}`
        this.mapText.textContent = `Bản đồ: ${mapLabel(state.map)}`
        this.settings.hidden = !isHost
        this.mapSelect.value = state.map
        const url = new URL(window.location.href)
        url.search = `?map=${encodeURIComponent(state.map)}&online=${encodeURIComponent(state.room)}`
        this.inviteInput.value = url.toString()
        this.drawSlots(state)

        const waiting = state.players.filter(player => player !== state.host && !state.ready.includes(player))
        if (isHost) {
            this.action.textContent = 'Bắt đầu trận'
            this.action.disabled = waiting.length > 0
            this.action.removeAttribute('aria-pressed')
            this.note.textContent = state.players.length === 1 ? 'Bạn đang ở một mình: gửi link mời, hoặc bắt đầu để chơi thử.'
                : waiting.length ? `Chờ người chơi ${waiting.join(', ')} sẵn sàng.`
                    : 'Mọi người đã sẵn sàng.'
        }
        else {
            const ready = state.ready.includes(state.you)
            this.action.textContent = ready ? 'Hủy sẵn sàng' : 'Sẵn sàng'
            this.action.disabled = false
            this.action.setAttribute('aria-pressed', String(ready))
            this.note.textContent = !state.players.includes(state.host) ? 'Chủ phòng đang vào lại...'
                : `Chủ phòng (người chơi ${state.host}) bắt đầu trận khi mọi người sẵn sàng.`
        }
    }

    /** A refusal from the server, or a lost connection. */
    showError(text: string) {
        this.error.textContent = text
        this.error.hidden = false
        window.clearTimeout(this.errorTimer)
        this.errorTimer = window.setTimeout(() => { this.error.hidden = true }, ERROR_SHOWN_MS)
    }

    setPing(text: string) {
        this.ping.textContent = text
    }

    destroy() {
        window.clearTimeout(this.errorTimer)
        window.clearTimeout(this.copiedTimer)
        this.root.remove()
    }

    private drawSlots(state: LobbyState) {
        const items: HTMLLIElement[] = []
        for (let slot = 1; slot <= state.maxPlayers; slot++) {
            const colour = COLOURS[slot - 1] ?? COLOURS[0]
            const here = state.players.includes(slot)
            const isHost = slot === state.host
            const ready = isHost || state.ready.includes(slot)
            const item = element('li', 'match-lobby-slot')
            item.dataset.colour = colour.key
            item.dataset.state = !here ? 'empty' : ready ? 'ready' : 'waiting'
            if (slot === state.you) item.dataset.you = ''

            const avatar = element('div', 'match-lobby-avatar')
            if (here) {
                const image = element('img')
                image.src = `${AVATARS}avatars_0${slot}.png`
                image.alt = ''
                avatar.append(image)
            }
            const text = element('div', 'match-lobby-slot-text')
            const name = element('p', 'match-lobby-slot-name', here ? `Người chơi ${slot}` : 'Chỗ trống')
            if (slot === state.you) name.append(element('span', 'match-lobby-tag', 'Bạn'))
            text.append(name, element('p', 'match-lobby-slot-colour', `Phe ${colour.name.toLowerCase()}`))
            const status = !here ? (isHost ? 'Đang vào lại' : 'Trống') : isHost ? 'Chủ phòng' : ready ? 'Sẵn sàng' : 'Đang chờ'
            item.append(avatar, text, element('span', 'match-lobby-status', status))
            items.push(item)
        }
        this.slots.replaceChildren(...items)
    }

    private act() {
        const state = this.state
        if (!state) return
        if (state.you === state.host) this.actions.start()
        else this.actions.ready(!state.ready.includes(state.you))
    }

    private async copyInvite() {
        const link = this.inviteInput.value
        try {
            await navigator.clipboard.writeText(link)
        }
        catch {
            // Without the clipboard (a page not on https): the link is selected, to copy by hand.
            this.inviteInput.focus()
            this.inviteInput.select()
            this.showError('Không sao chép được: hãy chép link đã chọn.')
            return
        }
        this.copyButton.textContent = 'Đã sao chép'
        window.clearTimeout(this.copiedTimer)
        this.copiedTimer = window.setTimeout(() => { this.copyButton.textContent = 'Sao chép link mời' }, 2000)
    }
}
