import * as Phaser from "phaser"
import { CAMERA_PAN, CAMERA_ZOOM } from "../configs/game"

export interface WorldPoint {
    x: number,
    y: number
}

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

/** How far (px) the mouse moves with the right button down before it drags the camera: less is a right click. */
export const RIGHT_DRAG_DISTANCE = 6
const SPEED_STORAGE_KEY = "camera-pan-speed"

/**
 * Camera controls in the style of League of Legends:
 * - the arrow keys (or WASD) scroll;
 * - drag with the right or the middle mouse button to pull the view along;
 * - Y locks the camera on the focused unit (and unlocks it); holding Space looks at it for a moment;
 * - holding F1, F2, ... looks at the base of player 1, 2, ...;
 * - the mouse wheel and +/- zoom, M switches between the whole map and the previous zoom.
 * The minimap moves the camera through lookAt().
 */
export class CameraController {
    locked = false
    /** Scroll speed of the keys, in screen pixels per second. */
    speed = CameraController.loadSpeed()
    private readonly camera: Phaser.Cameras.Scene2D.Camera
    private readonly keys?: Record<string, Phaser.Input.Keyboard.Key>
    /** Last mouse position of a drag with the middle or right button; `moving` once it pulls the view along. */
    private drag: { x: number, y: number, button: number, moving: boolean } | null = null
    /** The right button dragged the camera: letting go of it does not open the browser's menu, wherever the mouse is. */
    private noMenu = false
    /** Point the minimap is being dragged to. */
    private minimapTarget: WorldPoint | null = null
    private zoomBeforeOverview = CAMERA_ZOOM.DEFAULT
    private readonly removers: (() => void)[] = []

    constructor(scene: Phaser.Scene, private options: CameraControllerOptions) {
        this.camera = scene.cameras.main
        this.keys = scene.input.keyboard?.addKeys(
            "UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,F1,F2,F3,F4"
        ) as Record<string, Phaser.Input.Keyboard.Key>

        this.listen(window, "mousemove", this.onMouseMove)
        this.listen(window, "mousedown", this.onMouseDown)
        this.listen(window, "mouseup", (event: MouseEvent) => { if (event.button === this.drag?.button) this.drag = null })
        this.listen(window, "contextmenu", (event: MouseEvent) => {
            if (this.noMenu) event.preventDefault()
            this.noMenu = false
        })
        this.listen(window, "blur", () => this.drag = null)
        // Phaser fits the canvas to the window itself (Scale.RESIZE); the camera then has its new size. Resizing it here
        // as well would give it the size of the window before.
        const onResize = () => this.setZoom(this.camera.zoom)
        scene.scale.on(Phaser.Scale.Events.RESIZE, onResize)
        this.removers.push(() => scene.scale.off(Phaser.Scale.Events.RESIZE, onResize))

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
        if (this.locked || this.drag?.moving) return
        const down = (...names: string[]) => names.some(name => this.keys?.[name].isDown)
        const x = Number(down("RIGHT", "D")) - Number(down("LEFT", "A"))
        const y = Number(down("DOWN", "S")) - Number(down("UP", "W"))
        const step = this.speed * Math.min(delta, 100) / 1000 / this.camera.zoom
        this.camera.scrollX += x * step
        this.camera.scrollY += y * step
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

    private onMouseMove = (event: MouseEvent) => {
        if (!this.drag) return
        const { x, y, button } = this.drag
        if (!(event.buttons & (button === 1 ? 4 : 2))) {
            this.drag = null
            return
        }
        if (!this.drag.moving) {
            if (Math.hypot(event.clientX - x, event.clientY - y) <= RIGHT_DRAG_DISTANCE) return
            this.setLocked(false)
            this.noMenu = true
        }
        // Like dragging a sheet of paper: the point under the mouse follows the mouse.
        this.camera.scrollX -= (event.clientX - x) / this.camera.zoom
        this.camera.scrollY -= (event.clientY - y) / this.camera.zoom
        this.drag = { x: event.clientX, y: event.clientY, button, moving: true }
    }

    private onMouseDown = (event: MouseEvent) => {
        this.noMenu = false
        if (event.button === 2 && event.target === this.camera.scene.game.canvas && !this.drag)
            this.drag = { x: event.clientX, y: event.clientY, button: 2, moving: false }
        if (event.button !== 1) return
        // No auto-scroll cursor of the browser.
        event.preventDefault()
        this.setLocked(false)
        this.drag = { x: event.clientX, y: event.clientY, button: 1, moving: true }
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
