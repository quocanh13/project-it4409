import { CameraController } from "../camera/CameraController"
import { CAMERA_PAN } from "../configs/game"
import { getMapNames, getMapSize, MAP_SIZES, MAP_STYLES, MapSize, NO_MAP } from "../configs/maps"
import { createPanel } from "./panel"
import { FogOfWar } from "../fog/FogOfWar"

const PLAYER_COLOURS = ["xanh", "đỏ", "vàng", "tím"]

/**
 * The panel in the top left corner: a button per kind of map (it reloads the page on a random one), the
 * camera keys, the lock state and the scroll speed.
 */
export function createMapMenu(current: string, controller: CameraController, fog: FogOfWar): { showLock: (locked: boolean) => void } {
    const load = (names: string[]) => {
        const others = names.filter(name => name !== current)
        window.location.search = `?map=${others[Math.floor(Math.random() * others.length)] ?? names[0]}`
    }
    const menu = createPanel("left:10px;top:10px;padding:6px 10px;max-width:430px;line-height:1.5")
    const row = () => {
        const element = document.createElement("div")
        element.style.cssText = "display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:2px 0"
        menu.appendChild(element)
        return element
    }
    const button = (parent: HTMLElement, label: string, onClick: () => void) => {
        const element = document.createElement("button")
        element.textContent = label
        element.style.cssText = "font:12px monospace;cursor:pointer;padding:2px 7px"
        // Keeping the focus off the button, so that Space does not press it.
        element.onmousedown = event => event.preventDefault()
        element.onclick = onClick
        parent.appendChild(element)
        return element
    }

    // The size the style buttons load: that of the map on screen, until another one is picked.
    let size: MapSize = current === NO_MAP ? MAP_SIZES[0] : getMapSize(current)
    const maps = row()
    maps.append(current === NO_MAP ? "Bãi thử" : `Map ${current}`, " · Cỡ:")
    const sizes = MAP_SIZES.map(value => {
        const element = button(maps, "", () => {
            size = value
            load(getMapNames(value))
        })
        element.textContent = `${value}×${value}`
        if (current !== NO_MAP && value === size) element.style.fontWeight = "bold"
        return element
    })
    sizes[0].title = "Map lớn"
    const choices = row()
    for (const style of MAP_STYLES) button(choices, style.label, () => load(getMapNames(size, style.prefix)))
    button(choices, "Bãi thử cũ", () => load([NO_MAP]))

    const camera = row()
    const lock = button(camera, "", () => controller.setLocked(!controller.locked))
    const showLock = (locked: boolean) => lock.textContent = locked ? "Camera: KHOÁ (Y)" : "Camera: tự do (Y)"
    showLock(controller.locked)
    button(camera, "Toàn màn hình", () => {
        if (document.fullscreenElement) document.exitFullscreen()
        else document.documentElement.requestFullscreen()
    })

    const sight = row()
    const toggle = button(sight, "", () => setFog(!fog.enabled))
    // Which player is at the mouse: their units obey, and the screen shows what their team sees.
    sight.append("Bạn là")
    const players = fog.teams.flat().sort().map(player => {
        const element = button(sight, `P${player}`, () => {
            fog.setPlayer(player)
            showFog()
        })
        element.title = `Điều khiển người chơi ${player} (${PLAYER_COLOURS[player - 1]})`
        return { element, player }
    })
    const showFog = () => {
        toggle.textContent = fog.enabled ? "Sương mù: BẬT (V)" : "Sương mù: tắt (V)"
        for (const { element, player } of players) {
            const own = player === fog.player
            element.style.fontWeight = own ? "bold" : "normal"
            // Solid frame: you. Dashed frame: your team mates.
            element.style.outline = own ? "2px solid #fff" : fog.isSameTeam(player, fog.player) ? "2px dashed #fff" : "none"
        }
    }
    const setFog = (enabled: boolean) => {
        fog.setEnabled(enabled)
        showFog()
    }
    showFog()
    controller.onKey("v", () => setFog(!fog.enabled))

    const speed = row()
    speed.append("Tốc độ lia")
    const slider = document.createElement("input")
    slider.type = "range"
    slider.min = String(CAMERA_PAN.MIN_SPEED)
    slider.max = String(CAMERA_PAN.MAX_SPEED)
    slider.step = "100"
    slider.value = String(controller.speed)
    slider.oninput = () => controller.setSpeed(Number(slider.value))
    // Back to the game, so that the arrow keys scroll the map again.
    slider.onchange = () => slider.blur()
    speed.appendChild(slider)

    const help = document.createElement("details")
    const troops = document.createElement("details")
    troops.innerHTML = "<summary style='cursor:pointer'>Điều quân</summary>" +
        "Bấm / kéo chuột trái: chọn · Shift: thêm bớt<br>Bấm đúp: chọn cùng loại trên màn hình<br>" +
        "Chuột phải: đi (xếp đội hình), đánh địch, dân khai thác,<br>&nbsp;&nbsp;monk hồi máu, lính bắn xa lên tháp<br>" +
        "A rồi bấm: tấn công di chuyển · S: dừng<br>Ctrl/Alt + số: lưu nhóm · số: gọi nhóm (2 lần: nhìn)<br>" +
        "Chuột phải trên minimap: đi tới đó · Esc: bỏ chọn"
    menu.appendChild(troops)
    help.innerHTML = "<summary style='cursor:pointer'>Điều khiển camera</summary>" +
        "Rê chuột sát mép / mũi tên: lia<br>Giữ chuột giữa và kéo: kéo bản đồ<br>" +
        "Bấm, kéo chuột trái trên minimap: nhảy tới<br>Y: khoá vào quân đang chọn<br>Giữ Space: nhìn quân đang chọn<br>" +
        "Giữ F1–F4: nhìn nhà người chơi 1–4<br>Lăn chuột, + −: zoom<br>M: xem toàn map (Esc đóng)"
    menu.appendChild(help)
    return { showLock }
}
