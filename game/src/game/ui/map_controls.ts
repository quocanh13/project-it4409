import { CameraController } from "../camera/CameraController"
import { CAMERA_PAN } from "../configs/game"
import { getMapNames, getMapSize, MAP_SIZES, MAP_STYLES, MapSize, NO_MAP } from "../configs/maps"
import { collapsibleHeader } from "./dom"
import { createPanel } from "./panel"
import type { MapEffects } from "../effects/MapEffects"

/**
 * The panel in the top left corner: back to the main menu, the camera keys, the lock state and the scroll
 * speed. It folds to its first line. With ?debug also a button per kind of map (it reloads the page on a random one).
 */
export function createMapMenu(
    current: string,
    controller?: CameraController,
    effects?: MapEffects,
    layout?: { index: number, count: number },
    onShowUnits?: (shown: boolean) => void
): { showLock: (locked: boolean) => void } {
    const load = (names: string[]) => {
        const others = names.filter(name => name !== current)
        window.location.search = `?map=${others[Math.floor(Math.random() * others.length)] ?? names[0]}`
    }
    const menu = createPanel("left:10px;top:10px;padding:2px 5px;max-width:450px;line-height:1.5")
    // The build menu lies right below this one, which grows with its rows and the help.
    new ResizeObserver(() => document.documentElement.style.setProperty("--map-menu-bottom", `${menu.getBoundingClientRect().bottom}px`)).observe(menu, { box: "border-box" })
    const debug = new URLSearchParams(window.location.search).has("debug")
    const row = () => {
        const element = document.createElement("div")
        element.style.cssText = "display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:2px 0"
        menu.appendChild(element)
        return element
    }
    const button = (parent: HTMLElement, label: string, onClick: () => void) => {
        const element = document.createElement("button")
        element.textContent = label
        // Keeping the focus off the button, so that Space does not press it.
        element.onmousedown = event => event.preventDefault()
        element.onclick = onClick
        parent.appendChild(element)
        return element
    }

    const home = document.createElement("div")
    home.style.cssText = "display:flex;gap:6px;flex-wrap:wrap"
    menu.append(collapsibleHeader(menu, home))
    button(home, "← Menu chính", () => {
        const online = new URLSearchParams(window.location.search).has("online")
        if (!online || window.confirm("Rời trận và về menu chính?")) window.location.href = window.location.pathname
    })

    if (onShowUnits) {
        let shown = false
        const toggle = button(home, "Show unit: tắt", () => {
            shown = !shown
            toggle.textContent = shown ? "Show unit: BẬT" : "Show unit: tắt"
            onShowUnits(shown)
        })
        toggle.title = "Làm mờ công trình và cây che khuất lính"
    }

    // The map buttons are for testing: online they would leave the match.
    if (debug) {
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
        if (layout && layout.count > 1) {
            const resources = row()
            resources.append(`Bố cục tài nguyên ${layout.index + 1}/${layout.count}`)
            // The same map with the next layout.
            button(resources, "Đổi bố cục", () => {
                window.location.search = `?map=${current}&layout=${(layout.index + 1) % layout.count}`
            })
        }
    }

    let showLock = (_locked: boolean) => {}
    if (!controller) return { showLock }
    const camera = row()
    const lock = button(camera, "", () => controller.setLocked(!controller.locked))
    showLock = (locked: boolean) => lock.textContent = locked ? "Camera: KHOÁ (Y)" : "Camera: tự do (Y)"
    showLock(controller.locked)
    button(camera, "Toàn màn hình", () => {
        if (document.fullscreenElement) document.exitFullscreen()
        else document.documentElement.requestFullscreen()
    })

    if (effects) {
        const toggle = button(camera, "", () => setEffects(!effects.enabled))
        const setEffects = (enabled: boolean) => {
            effects.setEnabled(enabled)
            toggle.textContent = enabled ? "Hiệu ứng: BẬT (E)" : "Hiệu ứng: tắt (E)"
        }
        setEffects(effects.enabled)
        window.addEventListener("keydown", event => {
            if (event.key.toLowerCase() === "e" && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) setEffects(!effects.enabled)
        })
    }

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
    help.innerHTML = "<summary style='cursor:pointer'>Điều khiển camera</summary>" +
        "Mũi tên / WASD: lia<br>Giữ chuột phải (hoặc giữa) và kéo: kéo bản đồ<br>" +
        "Giữ chuột trái và bôi: chọn nhiều quân<br>Click chuột trái: ra lệnh cho quân đang chọn (hoặc chọn quân)<br>" +
        "Click chuột phải: hủy chọn quân<br>" +
        "Bấm, kéo chuột trái trên minimap: nhảy tới<br>Y: khoá vào quân đang chọn<br>Giữ Space: nhìn quân đang chọn<br>" +
        "Giữ F1–F4: nhìn nhà người chơi 1–4<br>Lăn chuột, + −: zoom<br>M: xem toàn map (Esc đóng) · E: bật tắt hiệu ứng"
    menu.appendChild(help)
    return { showLock }
}
