import * as Phaser from "phaser"
import { Entity } from "../entities/Entity"
import { Unit } from "../entities/units/Unit"
import { Warrior } from "../entities/units/soldiers/Warrior"
import type { GameScene } from "../scenes/GameScene"
import { MovementLayer, PATH_ALGORITHMS, WorldPoint } from "../terrains/GameMap"

/** A drag shorter than this (screen pixels) is a click. */
const DRAG_THRESHOLD = 6
/** Units sent to one point stand this many cells apart. */
const FORMATION_SPACING = 2
const SPAWN_COUNT = 10
const PANEL_REFRESH_MS = 250
const TARGET_MARK_MS = 1500

const COLOURS = {
    selection: 0x7cff6b,
    box: 0xffffff,
    path: 0xffe066,
    waypoint: 0xffffff,
    destination: 0xff5c5c,
    target: 0xff5c5c
}

interface OrderStats {
    units: number,
    totalMs: number,
    maxMs: number,
    expanded: number,
    unreachable: number,
    algorithm: string
}

/**
 * In-game tool to test moving troops and the path search (RTS controls):
 *   - left drag on the ground: select every unit inside the box; left click on a unit: select it;
 *     left click on empty ground: clear the selection
 *   - right click on the ground: the selected units walk there in formation;
 *     right click on a building or a unit: they attack it
 *   - N: spawn 10 warriors under the mouse    P: draw the paths of all units / of the selection only
 *   - A: switch the path search (JPS, A*, Dijkstra)    Esc: clear the selection
 * A panel in the top-left corner shows the selection and the measures of the last order.
 * Disabled with ?tester=0 in the URL.
 */
export class ArmyTester {
    private selection: Unit[] = []
    private readonly graphics: Phaser.GameObjects.Graphics
    private readonly panel: HTMLDivElement
    private dragStart: { screenX: number, screenY: number, worldX: number, worldY: number } | null = null
    private dragging = false
    private showAllPaths = false
    private lastOrder: OrderStats | null = null
    private targetMark: { x: number, y: number, until: number } | null = null
    private nextPanelRefresh = 0

    static isEnabled(): boolean {
        return new URLSearchParams(window.location.search).get("tester") !== "0"
    }

    constructor(private readonly scene: GameScene) {
        this.graphics = scene.add.graphics().setDepth(1000)
        this.panel = this.createPanel()
        scene.input.mouse?.disableContextMenu()

        scene.input.on("pointerdown", this.onPointerDown, this)
        scene.input.on("pointermove", this.onPointerMove, this)
        scene.input.on("pointerup", this.onPointerUp, this)
        scene.input.on("gameobjectdown", this.onObjectDown, this)
        scene.input.keyboard?.on("keydown", this.onKeyDown, this)
        scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this)
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.panel.remove())
    }

    // ------------------------------------------------------------ input
    private onPointerDown(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
        if (pointer.rightButtonDown()) {
            const target = over.find(o => o instanceof Entity) as Entity | undefined
            this.order(pointer.worldX, pointer.worldY, target)
            return
        }
        if (over.length > 0) return
        this.dragStart = { screenX: pointer.x, screenY: pointer.y, worldX: pointer.worldX, worldY: pointer.worldY }
        this.dragging = false
    }

    private onPointerMove(pointer: Phaser.Input.Pointer): void {
        if (!this.dragStart || !pointer.leftButtonDown()) return
        if (Math.hypot(pointer.x - this.dragStart.screenX, pointer.y - this.dragStart.screenY) > DRAG_THRESHOLD)
            this.dragging = true
    }

    private onPointerUp(pointer: Phaser.Input.Pointer): void {
        if (!this.dragStart) return
        if (this.dragging) {
            const rect = this.dragRect(pointer)
            this.selection = this.units().filter(unit => {
                const body = unit.body as Phaser.Physics.Arcade.Body
                return Phaser.Geom.Rectangle.Overlaps(rect, new Phaser.Geom.Rectangle(body.x, body.y, body.width, body.height))
            })
        } else {
            this.selection = []
        }
        this.dragStart = null
        this.dragging = false
        this.refreshPanel()
    }

    private onObjectDown(pointer: Phaser.Input.Pointer, object: Phaser.GameObjects.GameObject): void {
        if (pointer.leftButtonDown() && object instanceof Unit) {
            this.selection = [object]
            this.refreshPanel()
        }
    }

    private onKeyDown(event: KeyboardEvent): void {
        const key = event.key.toLowerCase()
        if (key === "n") this.spawnSquad()
        else if (key === "p") this.showAllPaths = !this.showAllPaths
        else if (key === "a") {
            const map = this.scene.map
            map.pathAlgorithm = PATH_ALGORITHMS[(PATH_ALGORITHMS.indexOf(map.pathAlgorithm) + 1) % PATH_ALGORITHMS.length]
        } else if (key === "escape") this.selection = []
        else return
        this.refreshPanel()
    }

    // ------------------------------------------------------------ orders
    /** Sends the selection to (x, y) in formation, or makes it attack `target`. */
    private order(x: number, y: number, target?: Entity): void {
        const units = this.selection.filter(unit => unit.active)
        if (units.length === 0) return
        const map = this.scene.map
        const stats: OrderStats = { units: 0, totalMs: 0, maxMs: 0, expanded: 0, unreachable: 0, algorithm: map.pathAlgorithm }
        const record = () => {
            const search = map.lastSearch
            if (!search) return
            stats.units++
            stats.totalMs += search.ms
            stats.maxMs = Math.max(stats.maxMs, search.ms)
            stats.expanded += search.expanded
            if (!search.reachedTarget) stats.unreachable++
        }

        if (target && !units.includes(target as Unit)) {
            for (const unit of units) {
                unit.changeToUseAbilityState(target, true, true)
                record()
            }
            this.targetMark = { x: target.x, y: target.y, until: this.scene.time.now + TARGET_MARK_MS }
        } else {
            for (const { unit, spot } of this.formation(units, x, y)) {
                unit.changeToMoveSate(spot.x, spot.y)
                record()
            }
            this.targetMark = { x, y, until: this.scene.time.now + TARGET_MARK_MS }
        }
        this.lastOrder = stats
        this.refreshPanel()
    }

    /**
     * One free cell per unit around (x, y), FORMATION_SPACING cells apart, closest cells first; each cell goes
     * to the closest unit still without one. Swimmers and walkers get spots on their own layer.
     */
    private formation(units: Unit[], x: number, y: number): { unit: Unit, spot: WorldPoint }[] {
        const map = this.scene.map
        const result: { unit: Unit, spot: WorldPoint }[] = []
        const byLayer = new Map<MovementLayer, Unit[]>()
        for (const unit of units) {
            const layer = unit.getMovementLayer()
            byLayer.set(layer, [...(byLayer.get(layer) ?? []), unit])
        }
        for (const [layer, group] of byLayer) {
            const taken = new Set<number>()
            const left = [...group]
            while (left.length > 0) {
                const found = map.findFreeSpot(x, y, 1, 1, layer, taken)
                if (!found) break
                const cell = found.cells[0]
                const cx = cell % map.width
                const cy = Math.floor(cell / map.width)
                for (let dy = 1 - FORMATION_SPACING; dy < FORMATION_SPACING; dy++)
                    for (let dx = 1 - FORMATION_SPACING; dx < FORMATION_SPACING; dx++)
                        if (map.inBounds(cx + dx, cy + dy)) taken.add((cy + dy) * map.width + cx + dx)
                let best = 0
                for (let k = 1; k < left.length; k++)
                    if (this.distance(left[k], found) < this.distance(left[best], found)) best = k
                result.push({ unit: left[best], spot: { x: found.x, y: found.y } })
                left.splice(best, 1)
            }
            // no free spot left (tiny island...): the others just head for the clicked point
            for (const unit of left) result.push({ unit, spot: { x, y } })
        }
        return result
    }

    private spawnSquad(): void {
        const pointer = this.scene.input.activePointer
        pointer.updateWorldPoint(this.scene.cameras.main)
        const taken = new Set<number>()
        const squad: Unit[] = []
        for (let k = 0; k < SPAWN_COUNT; k++) {
            const found = this.scene.map.findFreeSpot(pointer.worldX, pointer.worldY, 2, 2, "land", taken)
            if (!found) break
            for (const cell of found.cells) taken.add(cell)
            squad.push(new Warrior(this.scene, found.x, found.y, 1, "BLUE"))
        }
        this.selection = squad
    }

    // ------------------------------------------------------------ drawing
    private update(): void {
        this.selection = this.selection.filter(unit => unit.active && unit.body)
        const g = this.graphics
        const zoom = this.scene.cameras.main.zoom
        const line = 2 / zoom
        g.clear()

        for (const unit of this.selection) {
            const body = unit.body as Phaser.Physics.Arcade.Body
            g.lineStyle(line, COLOURS.selection, 1)
            g.strokeEllipse(body.center.x, body.bottom - 2, body.width * 1.1, body.width * 0.45)
        }

        const pathOwners = this.showAllPaths ? this.units() : this.selection
        for (const unit of pathOwners) this.drawPath(unit, line)

        if (this.targetMark && this.scene.time.now < this.targetMark.until) {
            const r = 10 / zoom
            g.lineStyle(line, COLOURS.target, 1)
            g.strokeCircle(this.targetMark.x, this.targetMark.y, r)
            g.lineBetween(this.targetMark.x - r, this.targetMark.y, this.targetMark.x + r, this.targetMark.y)
            g.lineBetween(this.targetMark.x, this.targetMark.y - r, this.targetMark.x, this.targetMark.y + r)
        }

        if (this.dragging) {
            const rect = this.dragRect(this.scene.input.activePointer)
            g.fillStyle(COLOURS.box, 0.12).fillRectShape(rect)
            g.lineStyle(line, COLOURS.box, 0.9).strokeRectShape(rect)
        }

        if (this.scene.time.now >= this.nextPanelRefresh) this.refreshPanel()
    }

    /** The rest of a unit's path: a line through its remaining waypoints, a dot on each, a square at the end. */
    private drawPath(unit: Unit, line: number): void {
        if (!unit.active || unit.path.length === 0 || unit.pathIndex >= unit.path.length) return
        const body = unit.body as Phaser.Physics.Arcade.Body
        const g = this.graphics
        const dot = 2.5 * line
        g.lineStyle(line, COLOURS.path, 0.85)
        g.beginPath()
        g.moveTo(body.center.x, body.center.y)
        for (let k = unit.pathIndex; k < unit.path.length; k++) g.lineTo(unit.path[k].x, unit.path[k].y)
        g.strokePath()
        g.fillStyle(COLOURS.waypoint, 0.9)
        for (let k = unit.pathIndex; k < unit.path.length - 1; k++) g.fillCircle(unit.path[k].x, unit.path[k].y, dot)
        const end = unit.path[unit.path.length - 1]
        g.fillStyle(COLOURS.destination, 1).fillRect(end.x - dot, end.y - dot, 2 * dot, 2 * dot)
    }

    // ------------------------------------------------------------ panel
    private createPanel(): HTMLDivElement {
        const panel = document.createElement("div")
        Object.assign(panel.style, {
            position: "fixed",
            top: "10px",
            left: "10px",
            padding: "8px 10px",
            background: "rgba(15, 20, 30, 0.78)",
            color: "#e8edf5",
            font: "12px/1.5 ui-monospace, Menlo, Consolas, monospace",
            borderRadius: "6px",
            pointerEvents: "none",
            whiteSpace: "pre",
            zIndex: "10"
        })
        document.body.appendChild(panel)
        return panel
    }

    private refreshPanel(): void {
        this.nextPanelRefresh = this.scene.time.now + PANEL_REFRESH_MS
        const map = this.scene.map
        const units = this.units()
        const moving = units.filter(unit => unit.path.length > 0 && unit.pathIndex < unit.path.length).length
        const names = new Map<string, number>()
        for (const unit of this.selection) names.set(unit.constructor.name, (names.get(unit.constructor.name) ?? 0) + 1)
        const picked = [...names].map(([name, n]) => `${n} ${name}`).join(", ") || "-"
        const order = this.lastOrder
        const lines = [
            "THỬ ĐIỀU QUÂN + TÌM ĐƯỜNG",
            `Thuật toán : ${map.pathAlgorithm.toUpperCase()}   (A đổi)`,
            `Đang chọn  : ${this.selection.length}  (${picked})`,
            `Đang đi    : ${moving} / ${units.length} đơn vị`,
            order
                ? `Lệnh cuối  : ${order.units} đường, ${order.algorithm.toUpperCase()}, tổng ${order.totalMs.toFixed(2)} ms, ` +
                  `chậm nhất ${order.maxMs.toFixed(2)} ms\n             ${order.expanded} ô đã duyệt` +
                  (order.unreachable ? `, ${order.unreachable} không tới được đích (dừng ở ô gần nhất)` : "")
                : "Lệnh cuối  : -",
            `FPS ${Math.round(this.scene.game.loop.actualFps)}   zoom ${this.scene.cameras.main.zoom.toFixed(2)}`,
            "",
            "Kéo chuột trái: chọn quân   Click quân: chọn 1",
            "Chuột phải: đi tới / tấn công mục tiêu",
            `N: sinh ${SPAWN_COUNT} lính   P: đường của ${this.showAllPaths ? "tất cả" : "quân đang chọn"}   Esc: bỏ chọn`,
            "Lăn chuột / + - : zoom   M: xem toàn map"
        ]
        this.panel.textContent = lines.join("\n")
    }

    // ------------------------------------------------------------ helpers
    private units(): Unit[] {
        return this.scene.gamePhysics.getAllUnits().filter(unit => unit.active)
    }

    private dragRect(pointer: Phaser.Input.Pointer): Phaser.Geom.Rectangle {
        pointer.updateWorldPoint(this.scene.cameras.main)
        const start = this.dragStart!
        return new Phaser.Geom.Rectangle(
            Math.min(start.worldX, pointer.worldX),
            Math.min(start.worldY, pointer.worldY),
            Math.abs(pointer.worldX - start.worldX),
            Math.abs(pointer.worldY - start.worldY)
        )
    }

    private distance(unit: Unit, point: WorldPoint): number {
        const body = unit.body as Phaser.Physics.Arcade.Body
        return Math.hypot(body.center.x - point.x, body.center.y - point.y)
    }
}
