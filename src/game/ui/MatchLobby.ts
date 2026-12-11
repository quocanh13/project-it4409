import type { MultiplayerSession } from '../net/session'

/** Wait for two or more players to confirm before creating the game world. */
export function waitInLobby(session: MultiplayerSession): Promise<void> {
    if (session.info.started) return Promise.resolve()
    return new Promise(resolve => {
        const root = document.createElement('section')
        root.dataset.gameUi = ''
        root.className = 'match-lobby'
        root.style.cssText = 'position:fixed;inset:0;z-index:100;display:grid;place-items:center;padding:20px;background:#100d0bea;color:#f8eed9;font:14px/1.5 Segoe UI,Arial,sans-serif'
        const card = document.createElement('div')
        card.style.cssText = 'width:min(430px,100%);padding:24px;border:1px solid #b08450;border-radius:12px;background:#241a14;box-shadow:0 20px 50px #0009'
        const title = document.createElement('h1')
        title.textContent = `Phòng ${session.room}`
        title.style.cssText = 'margin:0 0 6px;font-size:22px'
        const subtitle = document.createElement('p')
        subtitle.textContent = 'Mời ít nhất một người chơi khác. Trận bắt đầu khi tất cả đã sẵn sàng.'
        const roster = document.createElement('ul')
        roster.style.cssText = 'padding-left:20px;min-height:45px'
        const status = document.createElement('p')
        status.style.cssText = 'color:#d5ba91'
        const ready = document.createElement('button')
        ready.type = 'button'
        ready.textContent = 'Sẵn sàng'
        const copy = document.createElement('button')
        copy.type = 'button'
        copy.textContent = 'Sao chép link mời'
        for (const button of [ready, copy]) button.style.cssText = 'padding:8px 12px;margin-right:8px;background:#60462d;border:1px solid #b08450;border-radius:5px;color:#fff1d8;cursor:pointer'
        let isReady = false
        ready.onclick = () => {
            isReady = !isReady
            if (!session.send({ type: 'ready', ready: isReady })) isReady = false
            ready.textContent = isReady ? 'Hủy sẵn sàng' : 'Sẵn sàng'
        }
        copy.onclick = async () => {
            const link = `${location.origin}/join/${encodeURIComponent(session.room)}`
            await navigator.clipboard.writeText(link)
            copy.textContent = 'Đã sao chép'
            window.setTimeout(() => { copy.textContent = 'Sao chép link mời' }, 1500)
        }
        card.append(title, subtitle, roster, status, ready, copy)
        root.append(card)
        document.body.append(root)
        const unsubscribe = session.onChange(() => {
            const info = session.info
            if (!info) return
            roster.replaceChildren(...info.players.map(player => {
                const item = document.createElement('li')
                item.textContent = `${player.name}${player.factionId === info.factionId ? ' (bạn)' : ''} · ${player.ready ? 'Sẵn sàng' : 'Đang chờ'}`
                return item
            }))
            status.textContent = session.status === 'online'
                ? `${info.players.length}/${info.maxPlayers} người · Bản đồ ${info.map}`
                : 'Đang kết nối lại với server…'
            ready.disabled = session.status !== 'online'
            if (info.started) {
                unsubscribe()
                root.remove()
                resolve()
            }
        })
    })
}
