/** A new element with an optional class and text. */
export const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) => {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined) node.textContent = text
    return node
}

/** The top line of a HUD panel: its title and the button that folds the panel to this line, and opens it again. */
export function collapsibleHeader(panel: HTMLElement, title: string): HTMLElement {
    const header = element('div', 'game-hud-panel-header')
    const toggle = element('button', 'game-hud-panel-toggle', 'Thu gọn')
    toggle.type = 'button'
    toggle.setAttribute('aria-expanded', 'true')
    toggle.addEventListener('click', () => {
        const collapsed = panel.classList.toggle('is-collapsed')
        toggle.textContent = collapsed ? 'Mở' : 'Thu gọn'
        toggle.setAttribute('aria-expanded', String(!collapsed))
    })
    header.append(element('h2', undefined, title), toggle)
    return header
}

/** A room name nobody is likely to have: 6 letters and digits. */
export function newRoomName(): string {
    const letters = 'abcdefghijkmnpqrstuvwxyz23456789'
    return Array.from(crypto.getRandomValues(new Uint8Array(6)), byte => letters[byte % letters.length]).join('')
}

/** Milliseconds as mm:ss (minutes may pass 59: 75:03). */
export const formatDuration = (ms: number) => {
    const seconds = Math.max(0, Math.round(ms / 1000))
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
