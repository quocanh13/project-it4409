import * as Phaser from "phaser"
import { CAMERA_PAN, CAMERA_ZOOM } from "../configs/game"
import { WorldPoint } from "../pathfinding/NavMap"

export interface CameraControllerOptions {
    /** Size of the world (px). */
    width: number,
    height: number,
    /** What Y locks the camera on and Space jumps to (the last selected unit), if there is one. */
    getFocus: () => WorldPoint | undefined,
    /** Where the keys F1, F2, ... jump to. */
    bases: WorldPoint[],
    /** A world too big to draw at once: the camera cannot zoom out further than minZoom, and M calls
     * showOverview instead of zooming out to the whole map. */
    limit?: { minZoom: number, showOverview: () => void },
    /** Called when the camera gets locked or unlocked. */
    onLockChange?: (locked: boolean) => void
}

const SPEED_STORAGE_KEY = "camera-pan-speed"

/**
 * Camera controls in the style of League of Legends:
 * - move the mouse to an edge of the window, or use the arrow keys, to scroll;
 * - drag with the middle mouse button to pull the view along;
 * - Y locks the camera on the focused unit (and unlocks it); holding Space looks at it for a moment;
 * - holding F1, F2, ... looks at the base of player 1, 2, ...;
 * - the mouse wheel and +/- zoom, M switches between the whole map and the previous zoom.
 * The minimap moves the camera through lookAt().
 */
export class CameraController {
    locked = false
    /** Scroll speed of the mouse edges and the keys, in screen pixels per second. */
    speed = CameraController.loadSpeed()
    private readonly camera: Phaser.Cameras.Scene2D.Camera
    private readonly keys?: Record<string, Phaser.Input.Keyboard.Key>
    /** Mouse position relative to the window; null while the mouse is outside it. */
    private mouse: { x: number, y: number, overPanel: boolean } | null = null
    /** Last mouse position of a middle button drag. */
    private drag: { x: number, y: number } | null = null
    /** Point the minimap is being dragged to. */
    private minimapTarget: WorldPoint | null = null
    private zoomBeforeOverview = CAMERA_ZOOM.DEFAULT
    private readonly removers: (() => void)[] = []

    constructor(private scene: Phaser.Scene, private options: CameraControllerOptions) {
        this.camera = scene.cameras.main
        this.keys = scene.input.keyboard?.addKeys(
            "UP,DOWN,LEFT,RIGHT,SPACE,F1,F2,F3,F4"
        ) as Record<string, Phaser.Input.Keyboard.Key>

        this.listen(window, "mousemove", this.onMouseMove)
        this.listen(window, "mousedown", this.onMouseDown)
        this.listen(window, "mouseup", (event: MouseEvent) => { if (event.button === 1) this.drag = null })
        // Stop scrolling when the mouse leaves the window or the window loses the keyboard.
        this.listen(document.documentElement, "mouseleave", () => this.mouse = null)
        this.listen(window, "blur", () => { this.mouse = null; this.drag = null })
        this.listen(window, "resize", () => {
            scene.scale.resize(window.innerWidth, window.innerHeight)
            this.setZoom(this.camera.zoom)
        })

        scene.input.on("wheel", (_pointer: Phaser.Input.Pointer, _objects: unknown, _dx: number, dy: number) => {
            if (dy !== 0) this.setZoom(dy > 0 ? this.camera.zoom / CAMERA_ZOOM.STEP : this.camera.zoom * CAMERA_ZOOM.STEP)
        })
        scene.input.keyboard?.on("keydown", (event: KeyboardEvent) => {
            if (event.key === "-" || event.key === "_") this.setZoom(this.camera.zoom / CAMERA_ZOOM.STEP)
            else if (event.key === "+" || event.key === "=") this.setZoom(this.camera.zoom * CAMERA_ZOOM.STEP)
            else if (event.key === "m" || event.key === "M") this.toggleOverview()
            else if ((event.key === "y" || event.key === "Y") && !event.repeat) this.setLocked(!this.locked)
        })
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.removers.forEach(remove => remove()))
    }

    update(delta: number): void {
        // Looking somewhere for as long as something is held comes first, then the lock, then scrolling.
        const held = this.minimapTarget ?? this.heldBase() ?? (this.keys?.SPACE.isDown || this.locked ? this.options.getFocus() : undefined)
        if (held) {
            this.camera.centerOn(held.x, held.y)
            return
        }
        if (this.locked || this.drag) return
        const down = (name: string) => !!this.keys?.[name].isDown
        let x = Number(down("RIGHT")) - Number(down("LEFT"))
        let y = Number(down("DOWN")) - Number(down("UP"))
        const edge = this.edgeDirection()
        x = Phaser.Math.Clamp(x + edge.x, -1, 1)
        y = Phaser.Math.Clamp(y + edge.y, -1, 1)
        const step = this.speed * Math.min(delta, 100) / 1000 / this.camera.zoom
        this.camera.scrollX += x * step
        this.camera.scrollY += y * step
    }

    /** Runs `action` when a letter key is pressed (not held). */
    onKey(key: string, action: () => void): void {
        this.scene.input.keyboard?.on("keydown", (event: KeyboardEvent) => {
            if (event.key.toLowerCase() === key && !event.repeat) action()
        })
    }

    /** Centres the view on a point while the minimap is held there; null lets go. */
    lookAt(point: WorldPoint | null): void {
        this.minimapTarget = point
        if (point) this.camera.centerOn(point.x, point.y)
    }

    setLocked(locked: boolean): void {
        this.locked = locked
        this.options.onLockChange?.(locked)
    }

    setSpeed(speed: number): void {
        this.speed = Phaser.Math.Clamp(speed, CAMERA_PAN.MIN_SPEED, CAMERA_PAN.MAX_SPEED)
        try {
            localStorage.setItem(SPEED_STORAGE_KEY, String(this.speed))
        } catch {
            // Private windows may refuse storage: the speed then lasts until the page is closed.
        }
    }

    setZoom(zoom: number): void {
        const camera = this.camera
        const { width, height } = this.options
        const minZoom = Math.max(this.getOverviewZoom(), this.options.limit?.minZoom ?? 0)
        camera.setZoom(Phaser.Math.Clamp(zoom, minZoom, CAMERA_ZOOM.MAX))
        // When the view is wider (or taller) than the map, widen the bounds evenly so the map stays centred.
        const padX = Math.max(0, (camera.width / camera.zoom - width) / 2)
        const padY = Math.max(0, (camera.height / camera.zoom - height) / 2)
        camera.setBounds(-padX, -padY, width + 2 * padX, height + 2 * padY)
    }

    /** Zoom that shows the whole map: it fits the screen in both directions (with bars on two sides). */
    private getOverviewZoom(): number {
        return Math.min(this.camera.width / this.options.width, this.camera.height / this.options.height)
    }

    private toggleOverview(): void {
        if (this.options.limit) return this.options.limit.showOverview()
        const overview = this.getOverviewZoom()
        if (this.camera.zoom > overview * 1.01) {
            this.zoomBeforeOverview = this.camera.zoom
            this.setZoom(overview)
        } else {
            this.setZoom(this.zoomBeforeOverview)
        }
    }

    private heldBase(): WorldPoint | undefined {
        return this.options.bases.find((_, i) => this.keys?.[`F${i + 1}`]?.isDown)
    }

    /** -1, 0 or 1 in each direction, from the mouse being near an edge of the window. */
    private edgeDirection(): { x: number, y: number } {
        const mouse = this.mouse
        if (!mouse) return { x: 0, y: 0 }
        // Over a panel (menu, minimap) only the very edge scrolls, so its buttons can be used.
        const margin = mouse.overPanel ? CAMERA_PAN.PANEL_EDGE : CAMERA_PAN.EDGE
        const side = (position: number, size: number) => position < margin ? -1 : position >= size - margin ? 1 : 0
        return { x: side(mouse.x, window.innerWidth), y: side(mouse.y, window.innerHeight) }
    }

    private onMouseMove = (event: MouseEvent) => {
        const overPanel = event.target instanceof Element && event.target.closest("[data-panel]") !== null
        this.mouse = { x: event.clientX, y: event.clientY, overPanel }
        if (!this.drag) return
        if (!(event.buttons & 4)) {
            this.drag = null
            return
        }
        // Like dragging a sheet of paper: the point under the mouse follows the mouse.
        this.camera.scrollX -= (event.clientX - this.drag.x) / this.camera.zoom
        this.camera.scrollY -= (event.clientY - this.drag.y) / this.camera.zoom
        this.drag = { x: event.clientX, y: event.clientY }
    }

    private onMouseDown = (event: MouseEvent) => {
        if (event.button !== 1) return
        // No auto-scroll cursor of the browser.
        event.preventDefault()
        this.setLocked(false)
        this.drag = { x: event.clientX, y: event.clientY }
    }

    private listen<E extends Event>(target: EventTarget, type: string, handler: (event: E) => void): void {
        target.addEventListener(type, handler as EventListener)
        this.removers.push(() => target.removeEventListener(type, handler as EventListener))
    }

    private static loadSpeed(): number {
        try {
            const stored = Number(localStorage.getItem(SPEED_STORAGE_KEY))
            if (stored >= CAMERA_PAN.MIN_SPEED && stored <= CAMERA_PAN.MAX_SPEED) return stored
        } catch {
            // No storage: start with the default.
        }
        return CAMERA_PAN.SPEED
    }
}
