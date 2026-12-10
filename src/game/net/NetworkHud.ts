import type { MultiplayerSession, MultiplayerStatus } from "./session"

const STATUS_LABEL: Record<MultiplayerStatus, string> = {
    connecting: "Đang kết nối…",
    online: "Online",
    reconnecting: "Đang kết nối lại…",
    offline: "Mất kết nối"
}

/** Small fixed panel that shows the room, the player's faction and who else is in it. */
export class NetworkHud {
    private readonly root = document.createElement("div")
    private readonly main = document.createElement("div")
    private readonly detail = document.createElement("div")
    private readonly unsubscribe: () => void

    constructor(private readonly session: MultiplayerSession) {
        this.root.dataset.gameUi = ""
        this.root.style.cssText = [
            "position:fixed", "right:10px", "bottom:10px", "z-index:30",
            "padding:7px 10px", "border:1px solid #b08450", "border-radius:6px",
            "background:#241a14ed", "box-shadow:0 4px 14px #0008",
            "font:12px/1.35 'Segoe UI', Arial, sans-serif", "color:#f8eed9",
            "max-width:min(26rem, calc(100vw - 20px))", "pointer-events:auto"
        ].join(";")

        this.main.style.cssText = "font-weight:700"
        this.detail.style.cssText = "color:#d5ba91;font-size:11px;margin-top:2px"

        const copy = document.createElement("button")
        copy.type = "button"
        copy.textContent = "Copy link"
        copy.title = "Copy a link that puts another player in this room"
        copy.style.cssText = [
            "margin-left:8px", "padding:1px 6px", "font:11px inherit",
            "color:#f8eed9", "background:#60462d", "border:1px solid #b08450",
            "border-radius:4px", "cursor:pointer"
        ].join(";")
        copy.addEventListener("click", event => {
            event.stopPropagation()
            const link = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(this.session.info?.room ?? this.session.room)}`
            void navigator.clipboard?.writeText(link)
            copy.textContent = "Đã copy"
            window.setTimeout(() => { copy.textContent = "Copy link" }, 1200)
        })
        this.main.append(copy)

        this.root.append(this.main, this.detail)
        ;(document.getElementById("app") ?? document.body).append(this.root)

        this.unsubscribe = session.onChange(() => this.render())
    }

    private render() {
        const info = this.session.info
        if (!info) {
            this.setMainText(`Phòng ${this.session.room} · ${STATUS_LABEL[this.session.status]} `)
            this.detail.textContent = "Đang chờ server…"
            return
        }

        const others = info.players.filter(player => player.factionId !== info.factionId)
        const latency = this.session.latency !== undefined ? ` · ${this.session.latency}ms` : ""
        this.setMainText(
            `Phòng ${info.room} · ${info.name} (faction ${info.factionId}) · ` +
            `${info.players.length}/${info.maxPlayers} người · ${STATUS_LABEL[this.session.status]}${latency} `
        )

        this.detail.textContent = others.length === 0
            ? "Chưa có người chơi khác. Gửi link để thêm người."
            : `Cùng phòng: ${others.map(player => `${player.name} (${player.factionId})`).join(", ")}`
    }

    /** Keeps the copy button, which is the last child of the headline. */
    private setMainText(text: string) {
        const first = this.main.firstChild
        if (first instanceof Text) first.textContent = text
        else this.main.prepend(document.createTextNode(text))
    }

    destroy() {
        this.unsubscribe()
        this.root.remove()
    }
}
