import './main-menu.css'
import { MAP_NAMES } from '../configs/maps'
import { fillMapSelect } from './mapOptions'
import { drawMenuScene } from './menuScene'
import { api, type User } from '../network/api'
import { openAuthDialog } from './AuthDialog'
import { element } from './dom'

const DEFAULT_MAP = 'ngaunhien3'
/** The map chosen last time, kept for the next visit. */
const MAP_KEY = 'menu-map'

/** A room name nobody is likely to have: 6 letters and digits. */
function newRoomName(): string {
    const letters = 'abcdefghijkmnpqrstuvwxyz23456789'
    return Array.from(crypto.getRandomValues(new Uint8Array(6)), byte => letters[byte % letters.length]).join('')
}

/** What a player types as a room: the characters the server keeps (see server/src/main.ts). */
const cleanRoomName = (text: string) => text.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24)

/**
 * The page without ?map or ?online: create an online room, join one by its name, or play alone. Each choice
 * opens the game with its query (the game reads everything from there), so nothing of the game is loaded here.
 */
export function showMainMenu(parent: HTMLElement) {
    const root = element('main', 'main-menu')
    const scene = element('canvas', 'main-menu-scene')
    scene.setAttribute('aria-hidden', 'true')

    const card = element('section', 'main-menu-card')
    card.setAttribute('aria-labelledby', 'main-menu-title')
    const account = element('div', 'main-menu-account')
    account.setAttribute('aria-live', 'polite')
    const link = (text: string, onClick: () => void) => {
        const button = element('button', 'main-menu-link', text)
        button.type = 'button'
        button.onclick = onClick
        return button
    }
    const showAccount = (user: User | null) => {
        if (user) {
            const hello = element('span', 'main-menu-hello', 'Xin chào, ')
            hello.append(element('strong', undefined, user.displayName))
            account.replaceChildren(hello,
                link('Lịch sử trận', () => { window.location.search = '?history' }),
                link('Đăng xuất', async () => { await api.logout().catch(() => {}); showAccount(null) }))
        }
        else account.replaceChildren(element('span', 'main-menu-hello', 'Khách'),
            link('Đăng nhập', async () => showAccount(await openAuthDialog('login'))),
            link('Đăng ký', async () => showAccount(await openAuthDialog('register'))))
    }
    // Without a database the server has no accounts: the line stays hidden.
    account.hidden = true
    api.me().then(user => { showAccount(user); account.hidden = false }).catch(() => {})

    const title = element('h1', 'main-menu-title', 'Trận địa trung cổ')
    title.id = 'main-menu-title'
    const header = element('header', 'main-menu-header')
    header.append(title, element('p', 'main-menu-kicker', 'Chiến thuật thời gian thực · tối đa 4 người'))

    const open = (query: Record<string, string>) => {
        window.location.search = '?' + new URLSearchParams(query).toString()
    }

    const mapField = element('label', 'main-menu-field')
    const mapSelect = element('select', 'main-menu-input')
    fillMapSelect(mapSelect)
    const saved = localStorage.getItem(MAP_KEY)
    mapSelect.value = saved && MAP_NAMES.includes(saved) ? saved : DEFAULT_MAP
    mapSelect.onchange = () => localStorage.setItem(MAP_KEY, mapSelect.value)
    mapField.append(element('span', 'main-menu-label', 'Bản đồ'), mapSelect)

    const create = element('button', 'main-menu-button main-menu-button-primary', 'Tạo phòng online')
    create.type = 'button'
    create.onclick = () => open({ map: mapSelect.value, online: newRoomName() })

    const join = element('form', 'main-menu-join')
    const roomInput = element('input', 'main-menu-input')
    roomInput.name = 'room'
    roomInput.placeholder = 'Nhập mã phòng'
    roomInput.autocomplete = 'off'
    roomInput.spellcheck = false
    roomInput.maxLength = 24
    roomInput.setAttribute('aria-label', 'Mã phòng')
    const joinButton = element('button', 'main-menu-button', 'Vào phòng')
    joinButton.type = 'submit'
    join.append(roomInput, joinButton)
    const error = element('p', 'main-menu-error')
    error.setAttribute('role', 'alert')
    error.hidden = true
    join.onsubmit = event => {
        event.preventDefault()
        const room = cleanRoomName(roomInput.value)
        if (!room) {
            error.textContent = 'Nhập mã phòng (chữ, số, - hoặc _).'
            error.hidden = false
            roomInput.focus()
            return
        }
        // The room keeps its own map: the page opens it once the server says which (see OnlineGame).
        open({ map: mapSelect.value, online: room })
    }
    roomInput.oninput = () => { error.hidden = true }

    const practice = element('button', 'main-menu-button', 'Chơi offline')
    practice.type = 'button'
    practice.onclick = () => open({ map: mapSelect.value })

    card.append(account, header, mapField, create, join, error, element('p', 'main-menu-or', 'hoặc'), practice,
        element('p', 'main-menu-hint', 'Tạo phòng rồi gửi link mời trong phòng chờ. Chơi offline: một mình trên bản đồ đã chọn.'))
    root.append(scene, card)
    parent.append(root)
    drawMenuScene(scene, card)
    create.focus()
}
