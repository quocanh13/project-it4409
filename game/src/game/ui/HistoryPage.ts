import './frames.css'
import './history.css'
import { ApiError, api, errorText, type MatchSummary, type Stats } from '../network/api'
import { openAuthDialog } from './AuthDialog'
import { element, formatDuration, newRoomName } from './dom'
import { DEFAULT_MAP, mapLabel } from './mapOptions'

const COLOURS = ['blue', 'red', 'yellow', 'purple']
const PAGE = 20

/** What a match came to for the player: its label, and its kind for the colour. */
function outcome(match: MatchSummary): [string, string] {
    if (match.status === 'desync') return ['Lệch trận', 'neutral']
    if (match.status === 'abandoned') return ['Bỏ dở', 'neutral']
    if (match.status === 'playing') return ['Đang chơi', 'neutral']
    return match.you.result === 'win' ? ['Thắng', 'win'] : match.you.result === 'left' ? ['Rời trận', 'neutral'] : ['Thua', 'lose']
}

function statTiles(stats: Stats) {
    const tiles = element('dl', 'history-stats')
    const decided = stats.wins + stats.losses
    const rate = decided ? `${Math.round(stats.wins / decided * 100)}%` : '–'
    for (const [label, value] of [['Số trận', stats.matches], ['Thắng', stats.wins], ['Thua', stats.losses], ['Tỉ lệ thắng', rate]] as const) {
        const tile = element('div', 'history-stat')
        tile.append(element('dt', 'history-stat-label', label), element('dd', 'history-stat-value', String(value)))
        tiles.append(tile)
    }
    return tiles
}

function row(match: MatchSummary) {
    const item = element('li', 'history-row')
    const [label, kind] = outcome(match)
    const result = element('span', 'history-result', label)
    result.dataset.kind = kind
    const length = match.durationS === null ? '–' : formatDuration(match.durationS * 1000)
    const info = element('div', 'history-info')
    info.append(element('p', 'history-map', `${mapLabel(match.map)} · ${length}`),
        element('p', 'history-when', new Date(match.startedAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })))
    const players = element('ul', 'history-players')
    for (const player of match.players) {
        const chip = element('li', 'history-player', player.name)
        chip.dataset.colour = COLOURS[player.slot - 1] ?? 'blue'
        if (player.slot === match.you.slot) chip.dataset.you = ''
        players.append(chip)
    }
    item.append(result, info, players)
    if (match.replay) {
        const replay = element('a', 'history-button', 'Xem lại')
        replay.href = `?replay=${match.id}`
        item.append(replay)
    }
    return item
}

/** ?history: the signed-in player's stats and matches, newest first, 20 at a time. Only DOM: no game. */
export async function showHistory(parent: HTMLElement): Promise<void> {
    const root = element('main', 'history')
    const card = element('section', 'history-card')
    card.setAttribute('aria-labelledby', 'history-title')
    const header = element('header', 'history-header')
    const title = element('h1', 'history-title', 'Lịch sử trận')
    title.id = 'history-title'
    const back = element('a', 'history-button', '← Menu chính')
    back.href = window.location.pathname
    header.append(title, back)
    const status = element('p', 'history-status')
    status.setAttribute('role', 'status')
    card.append(header, status)
    root.append(card)
    parent.append(root)

    let user
    try { user = await api.me() }
    catch (error) {
        // No database on the server: there are no accounts to log in to, and no history.
        status.textContent = error instanceof ApiError && error.status === 503
            ? 'Server chưa có cơ sở dữ liệu nên không lưu lịch sử trận.' : errorText(error)
        return
    }
    if (!user) user = await openAuthDialog('login')
    if (!user) { status.textContent = 'Hãy đăng nhập để xem lịch sử trận.'; return }

    const list = element('ol', 'history-list')
    const more = element('button', 'history-button history-more', 'Tải thêm')
    more.type = 'button'
    more.hidden = true
    let oldest: number | undefined
    const load = async () => {
        more.disabled = true
        try {
            const matches = await api.matches(oldest)
            for (const match of matches) list.append(row(match))
            if (matches.length) oldest = matches[matches.length - 1].id
            more.hidden = matches.length < PAGE
            if (!list.children.length) {
                status.textContent = 'Bạn chưa chơi trận online nào. '
                const create = element('a', 'history-button history-button-primary', 'Tạo phòng')
                // The menu's "Tạo phòng online": a new room on the default map.
                create.href = `?${new URLSearchParams({ map: DEFAULT_MAP, online: newRoomName() })}`
                status.append(create)
            }
        }
        catch (error) { status.textContent = errorText(error) }
        finally { more.disabled = false }
    }
    more.onclick = load
    try { card.insertBefore(statTiles(await api.stats()), status) }
    catch (error) { status.textContent = errorText(error) }
    card.append(list, more)
    await load()
}
