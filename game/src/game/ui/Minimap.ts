import * as Phaser from "phaser"
import { CameraController } from "../camera/CameraController"
import { MapGridData } from "../types/maps"
import { WorldPoint } from "../camera/CameraController"
import { createPanel } from "./panel"

/** Longest side of the minimap on the page (px), and of the picture it draws (sharp when enlarged). */
const MINIMAP_SIZE = 220
const PICTURE_SIZE = 880
/** How often (ms) units, buildings and the view frame are redrawn. */
const REDRAW_INTERVAL = 80
const FACTION_COLOURS: Record<number, string> = { 0: "#8a6a4a", 1: "#2f7bff", 2: "#ff4436", 3: "#ffd53a", 4: "#b15cff" }
const GROUND_COLOURS = ["#8db552", "#5fa463", "#7f9758", "#a8c46a"]

/** A resource on the ground: where it stands (its feet) and what it is. */
export interface ResourceMark {
    x: number,
    y: number,
    kind: "tree" | "gold" | "sheep" | "pig"
}

/** Colour and size (px on the page) of a resource on the minimap. Drawn in this order. */
const RESOURCE_STYLE: Record<ResourceMark["kind"], { colour: string, size: number, outline: boolean }> = {
    tree: { colour: "#1d5a31", size: 1.8, outline: false },
    sheep: { colour: "#ffffff", size: 2.4, outline: true },
    pig: { colour: "#ff8fb3", size: 2.4, outline: true },
    // Orange: yellow is the colour of a faction.
    gold: { colour: "#ff8a1a", size: 3.6, outline: true }
}
/** How often (ms) the resources are redrawn: they hardly change, and there can be ten thousand. */
const RESOURCE_INTERVAL = 500

export interface MinimapMark {
    x: number,
    y: number,
    factionId: number,
    isBuilding: boolean
}

/**
 * The map in the bottom right corner: terrain, resources (trees, gold, sheep, pigs), units and buildings in
 * their faction colours, and the frame of what the camera shows. Clicking or dragging on it moves the camera, as in League of Legends.
 */
export class Minimap {
    private readonly canvas = document.createElement("canvas")
    private readonly terrain = document.createElement("canvas")
    /** The resources, drawn once in a while and laid over the terrain. */
    private readonly resources = document.createElement("canvas")
    private nextResources = 0
    private readonly panel: HTMLDivElement
    private enlarged = false
    /** Picture pixels per world pixel. */
    private readonly scale: number
    private dragging = false
    private nextRedraw = 0

    constructor(
        private scene: Phaser.Scene,
        private controller: CameraController,
        private width: number,
        private height: number,
        data: MapGridData | undefined,
        private getMarks: () => MinimapMark[],
        private getResources: () => ResourceMark[] = () => []
    ) {
        this.scale = PICTURE_SIZE / Math.max(width, height)
        this.canvas.width = Math.round(width * this.scale)
        this.canvas.height = Math.round(height * this.scale)
        this.resources.width = this.canvas.width
        this.resources.height = this.canvas.height
        this.canvas.style.cssText = "display:block;cursor:pointer;touch-action:none"
        this.paintTerrain(data)

        this.panel = createPanel("right:10px;bottom:calc(10px + var(--bottom-bar, 0px))")
        this.panel.id = "minimap"
        this.panel.appendChild(this.canvas)
        this.setEnlarged(false)
        scene.input.keyboard?.on("keydown-ESC", () => this.setEnlarged(false))
        this.canvas.addEventListener("pointerdown", event => {
            if (event.button !== 0) return
            this.dragging = true
            this.canvas.setPointerCapture(event.pointerId)
            this.controller.lookAt(this.toWorld(event))
        })
        this.canvas.addEventListener("pointermove", event => {
            if (this.dragging) this.controller.lookAt(this.toWorld(event))
        })
        const release = () => {
            if (!this.dragging) return
            this.dragging = false
            this.controller.lookAt(null)
            // The big map has done its job once a place has been picked.
            this.setEnlarged(false)
        }
        this.canvas.addEventListener("pointerup", release)
        this.canvas.addEventListener("pointercancel", release)
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.panel.remove())
    }

    /** Switches between the corner and a big map in the middle of the screen. */
    toggle(): void {
        this.setEnlarged(!this.enlarged)
    }

    private setEnlarged(enlarged: boolean): void {
        this.enlarged = enlarged
        const longest = enlarged ? Math.min(window.innerWidth, window.innerHeight) * 0.9 : MINIMAP_SIZE
        const factor = longest / Math.max(this.canvas.width, this.canvas.height)
        this.canvas.style.width = `${this.canvas.width * factor}px`
        this.canvas.style.height = `${this.canvas.height * factor}px`
        Object.assign(this.panel.style, enlarged
            ? { right: "auto", bottom: "auto", left: "50%", top: "50%", transform: "translate(-50%, -50%)", zIndex: "20" }
            : { left: "auto", top: "auto", right: "10px", bottom: "calc(10px + var(--bottom-bar, 0px))", transform: "none", zIndex: "10" })
        this.nextRedraw = 0
        this.nextResources = 0
    }

    update(time: number): void {
        if (time < this.nextRedraw && !this.dragging) return
        this.nextRedraw = time + REDRAW_INTERVAL
        const context = this.canvas.getContext("2d")!
        context.drawImage(this.terrain, 0, 0, this.canvas.width, this.canvas.height)
        // Picture pixels per page pixel: the marks keep their size on the page.
        const pixel = this.canvas.width / (this.canvas.clientWidth || MINIMAP_SIZE)
        if (time >= this.nextResources) {
            this.nextResources = time + RESOURCE_INTERVAL
            this.paintResources(pixel)
        }
        context.drawImage(this.resources, 0, 0)
        for (const mark of this.getMarks()) {
            const size = (mark.isBuilding ? 8 : 3) * pixel
            const x = mark.x * this.scale - size / 2
            const y = mark.y * this.scale - size / 2
            context.fillStyle = "#000"
            context.fillRect(x - pixel, y - pixel, size + 2 * pixel, size + 2 * pixel)
            context.fillStyle = FACTION_COLOURS[mark.factionId] ?? "#fff"
            context.fillRect(x, y, size, size)
        }
        const view = this.scene.cameras.main.worldView
        context.strokeStyle = "#fff"
        context.lineWidth = 1.5 * pixel
        context.strokeRect(view.x * this.scale, view.y * this.scale, view.width * this.scale, view.height * this.scale)
    }

    private paintResources(pixel: number): void {
        const context = this.resources.getContext("2d")!
        context.clearRect(0, 0, this.resources.width, this.resources.height)
        const marks = this.getResources()
        for (const kind of Object.keys(RESOURCE_STYLE) as ResourceMark["kind"][]) {
            const style = RESOURCE_STYLE[kind]
            const size = style.size * pixel
            for (const mark of marks) {
                if (mark.kind !== kind) continue
                const x = mark.x * this.scale - size / 2
                const y = mark.y * this.scale - size / 2
                if (style.outline) {
                    context.fillStyle = "#000"
                    context.fillRect(x - pixel * 0.7, y - pixel * 0.7, size + pixel * 1.4, size + pixel * 1.4)
                }
                context.fillStyle = style.colour
                context.fillRect(x, y, size, size)
            }
        }
    }

    /** One pixel per cell: sea, ground by height, and darker where nobody can stand (woods, cliffs, rocks). */
    private paintTerrain(data: MapGridData | undefined): void {
        this.terrain.width = data?.width ?? 1
        this.terrain.height = data?.height ?? 1
        const context = this.terrain.getContext("2d")!
        context.fillStyle = "#e8e8e8"
        context.fillRect(0, 0, this.terrain.width, this.terrain.height)
        if (!data) return
        for (let y = 0; y < data.height; y++) {
            for (let x = 0; x < data.width; x++) {
                const level = data.heights[y][x]
                context.fillStyle = level < 0 ? "#47aba9" : data.walkable[y][x] ? GROUND_COLOURS[level] : "#2f6340"
                context.fillRect(x, y, 1, 1)
            }
        }
    }

    private toWorld(event: PointerEvent): WorldPoint {
        const box = this.canvas.getBoundingClientRect()
        return {
            x: Phaser.Math.Clamp((event.clientX - box.left) / box.width, 0, 1) * this.width,
            y: Phaser.Math.Clamp((event.clientY - box.top) / box.height, 0, 1) * this.height
        }
    }
}
