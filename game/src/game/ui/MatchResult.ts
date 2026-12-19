/** The match's id once the server saved it: the result screen then offers its replay. */
let replayId: number | undefined

function addReplayLink(card: Element, id: number) {
    if (card.querySelector('.match-result-replay')) return
    const link = document.createElement('a')
    link.className = 'match-result-replay'
    link.textContent = 'Xem lại'
    link.href = `?replay=${id}`
    link.style.cssText = 'display:inline-block;margin-left:10px;padding:9px 16px;background:#60462d;border:1px solid #b08450;border-radius:5px;color:#fff1d8;text-decoration:none'
    card.append(link)
}

/** Called when the server saved the match (OnlineGame, "saved"), before or after the result is shown. */
export function setReplayLink(id: number): void {
    replayId = id
    const card = document.querySelector('.match-result > div')
    if (card) addReplayLink(card, id)
}

export function showMatchResult(victory: boolean): void {
    if (document.querySelector('.match-result')) return
    const root = document.createElement('section')
    root.className = 'match-result'
    root.dataset.gameUi = ''
    root.style.cssText = 'position:fixed;inset:0;z-index:110;display:grid;place-items:center;background:#100d0bdc;color:#fff1d8;font:16px Segoe UI,Arial,sans-serif'
    const card = document.createElement('div')
    card.style.cssText = 'padding:32px 40px;text-align:center;border:1px solid #b08450;border-radius:12px;background:#241a14;box-shadow:0 20px 50px #0009'
    const title = document.createElement('h1')
    title.textContent = victory ? 'Chiến thắng!' : 'Thất bại'
    title.style.cssText = 'margin:0 0 18px;color:' + (victory ? '#ffe08a' : '#ff9c87')
    const replay = document.createElement('button')
    replay.textContent = 'Về menu chính'
    replay.style.cssText = 'padding:9px 16px;background:#60462d;border:1px solid #b08450;border-radius:5px;color:#fff1d8;cursor:pointer'
    replay.onclick = () => { location.href = location.pathname }
    card.append(title, replay)
    if (replayId !== undefined) addReplayLink(card, replayId)
    root.append(card)
    document.body.append(root)
}
