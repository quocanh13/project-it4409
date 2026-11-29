import * as Phaser from "phaser"
import { Entity } from "../entities/Entity"
import { Unit } from "../entities/units/Unit"
import { RangedUnit } from "../entities/units/RangedUnit"
import { Pawn } from "../entities/units/soldiers/Pawn"
import { Monk } from "../entities/units/soldiers/Monk"
import { Building } from "../entities/buildings/Building"
import { RangedBuilding } from "../entities/buildings/RangedBuilding"
import { Resource } from "../entities/resources/Resource"
import { AttackMoveState } from "../entities/units/states/UnitState"
import { MovementLayer, WorldPoint } from "../pathfinding/NavMap"
import { createPanel } from "../ui/panel"
import { DEPTH } from "../configs/game"
import type { GameScene } from "./GameScene"

/** A press that moves less than this (screen px) is a click, not a drag. */
const CLICK_SLOP = 6
/** Two clicks, or two presses of a group number, this close (ms) count as double. */
const DOUBLE_TIME = 350
/** A click that hits no sprite still picks a unit this close (world px). */
const PICK_RADIUS = 24
/** Cells of free ground each unit of a formation takes, per side. */
const FORMATION_SPACING = 2
const OWN_COLOUR = 0x7dff6a
const OTHER_COLOUR = 0xff5a4a
const MOVE_COLOUR = 0x7dff6a
const ATTACK_COLOUR = 0xff4436

/**
 * Commanding the troops, as in Age of Empires. The player controls the units of the faction whose view is
 * shown (FogOfWar.player):
 * - left click selects, dragging selects everything in the box, double click all units of one kind on
 *   screen, Shift adds or removes;
 * - right click orders the selection: ground = move in formation, enemy = attack, resource = gather (pawns),
 *   damaged friend = heal (monks), own tower or castle = garrison (ranged units);
 * - A then click = attack-move; S = stop; Ctrl/Alt + number saves a group, the number selects it (twice:
 *   look at it); Esc deselects.
 */
export class GameController{
    /** Selected units of the player, or a single other entity that is only being looked at. */
    private selection: Entity[] = []
    private readonly groups = new Map<number, Unit[]>()
    private dragStart: { world: WorldPoint, screen: WorldPoint } | null = null
    private attackMoveArmed = false
    private lastClick = { entity: undefined as Entity | undefined, time: 0 }
    private lastGroup = { key: 0, time: 0 }
    private readonly rings: Phaser.GameObjects.Graphics
    private readonly box: Phaser.GameObjects.Graphics
    private panel?: HTMLDivElement
    private panelText = ""

    constructor(
        private scene: GameScene
    ){
        this.rings = scene.add.graphics().setDepth(DEPTH.SELECTION)
        this.box = scene.add.graphics().setDepth(DEPTH.SELECTION_BOX)
        scene.input.mouse?.disableContextMenu()
        scene.input.on("pointerdown", this.onPointerDown, this)
        scene.input.on("pointerup", this.onPointerUp, this)
        scene.input.on("pointerupoutside", this.onPointerUp, this)
        scene.input.keyboard?.on("keydown", this.onKeyDown, this)
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.panel?.remove())
    }

    /** The middle of the selected units: what the camera locks on. */
    getFocus(): WorldPoint | undefined {
        const units = this.selection.filter(entity => entity.active)
        if (units.length === 0) return undefined
        return {
            x: units.reduce((sum, unit) => sum + unit.x, 0) / units.length,
            y: units.reduce((sum, unit) => sum + unit.y, 0) / units.length
        }
    }

    /** The selected units the player can command. */
    getSelectedUnits(): Unit[] {
        return this.selection.filter((entity): entity is Unit => entity instanceof Unit && entity.active && this.isOwn(entity))
    }

    update(): void {
        const player = this.scene.fog.player
        // Drop what died, went into the fog, or belongs to the player we have just switched away from.
        const kept = this.selection.filter(entity => entity.active && this.scene.fog.canSee(entity)
            && (this.selection.length === 1 || this.factionOf(entity) === player))
        if (kept.length !== this.selection.length) this.select(kept)
        this.drawSelection()
        this.drawDragBox()
        this.refreshPanel()
    }

    // ---------------------------------------------------------------- mouse
    private onPointerDown(pointer: Phaser.Input.Pointer): void {
        // The middle button drags the camera.
        if (pointer.middleButtonDown()) return
        const world = pointer.positionToCamera(this.scene.cameras.main) as Phaser.Math.Vector2
        if (pointer.rightButtonDown()) {
            this.setAttackMove(false)
            this.orderAt({ x: world.x, y: world.y }, this.entityAt(pointer))
            return
        }
        if (this.attackMoveArmed) {
            this.setAttackMove(false)
            this.orderAt({ x: world.x, y: world.y }, this.entityAt(pointer), true)
            return
        }
        this.dragStart = { world: { x: world.x, y: world.y }, screen: { x: pointer.x, y: pointer.y } }
    }

    private onPointerUp(pointer: Phaser.Input.Pointer): void {
        const start = this.dragStart
        if (!start || pointer.leftButtonDown()) return
        this.dragStart = null
        this.box.clear()
        const add = !!(pointer.event as MouseEvent).shiftKey
        if (Math.hypot(pointer.x - start.screen.x, pointer.y - start.screen.y) < CLICK_SLOP)
            return this.click(this.entityAt(pointer), add)

        const end = pointer.positionToCamera(this.scene.cameras.main) as Phaser.Math.Vector2
        const area = new Phaser.Geom.Rectangle(
            Math.min(start.world.x, end.x), Math.min(start.world.y, end.y),
            Math.abs(end.x - start.world.x), Math.abs(end.y - start.world.y))
        const units = this.ownUnits().filter(unit => area.contains(unit.x, unit.y))
        if (units.length > 0) return this.select(add ? [...new Set([...this.getSelectedUnits(), ...units])] : units)
        // No unit in the box: pick a building of the player, if any.
        const building = this.ownBuildings().find(building => area.contains(building.x, building.y))
        if (!add) this.select(building ? [building] : [])
    }

    private click(entity: Entity | undefined, add: boolean): void {
        const now = this.scene.time.now
        const isDouble = entity !== undefined && entity === this.lastClick.entity && now - this.lastClick.time < DOUBLE_TIME
        this.lastClick = { entity, time: now }
        if (!entity) {
            if (!add) this.select([])
            return
        }
        if (entity instanceof Unit && this.isOwn(entity)) {
            if (isDouble) {
                const view = this.scene.cameras.main.worldView
                return this.select(this.ownUnits().filter(unit => unit.constructor === entity.constructor && view.contains(unit.x, unit.y)))
            }
            if (add) {
                const units = this.getSelectedUnits()
                return this.select(units.includes(entity) ? units.filter(unit => unit !== entity) : [...units, entity])
            }
        }
        this.select([entity])
    }

    // ---------------------------------------------------------------- orders
    /** Orders the selected units to a point, or to what is on it. */
    orderAt(point: WorldPoint, target?: Entity, attackMove = false): void {
        const units = this.getSelectedUnits()
        if (units.length === 0) return
        // A new order replaces an interrupted attack-move.
        for (const unit of units) unit.resumeOrder = undefined

        if (target instanceof Resource) {
            const pawns = units.filter(unit => unit instanceof Pawn)
            for (const pawn of pawns) pawn.onClick(target)
            this.move(units.filter(unit => !(unit instanceof Pawn)), target)
            return this.flash(target, MOVE_COLOUR)
        }
        const faction = target ? this.factionOf(target) : undefined
        if (target && faction !== undefined) {
            if (!this.scene.fog.isSameTeam(faction, this.scene.fog.player)) {
                // Pawns and monks cannot fight: they stay where they are.
                for (const unit of units.filter(unit => this.canFight(unit))) unit.onClick(target)
                return this.flash(target, ATTACK_COLOUR)
            }
            const others = units.filter(unit => {
                if (unit === target) return false
                if (faction !== unit.factionId) return true
                if (unit instanceof Monk && target instanceof Unit && !target.isFullHp()) {
                    unit.onClick(target)
                    return false
                }
                if (unit instanceof RangedUnit && !(unit instanceof Monk) && target instanceof RangedBuilding) {
                    unit.onClick(target)
                    return false
                }
                return true
            })
            this.move(others, target)
            return this.flash(target, MOVE_COLOUR)
        }
        this.move(units, point, attackMove)
        this.flash(point, attackMove ? ATTACK_COLOUR : MOVE_COLOUR)
    }

    /** Sends the units to a point, each to its own free spot around it. With attackMove, the ones that can
     * fight engage the enemies they meet on the way. */
    private move(units: Unit[], point: WorldPoint, attackMove = false): void {
        for (const { unit, spot } of this.formation(units, point)) {
            if (attackMove && this.canFight(unit)) unit.changeState(new AttackMoveState(unit, spot.x, spot.y))
            else unit.changeToMoveSate(spot.x, spot.y)
        }
    }

    /** A spot for every unit, packed around the point: on land for walkers, on water for fish. The units
     * closest to the point choose first, each the spot closest to itself. */
    private formation(units: Unit[], point: WorldPoint): { unit: Unit, spot: WorldPoint }[] {
        if (units.length === 1) return [{ unit: units[0], spot: point }]
        const distance = (a: WorldPoint, b: WorldPoint) => Math.hypot(a.x - b.x, a.y - b.y)
        const result: { unit: Unit, spot: WorldPoint }[] = []
        for (const layer of ["land", "water"] as MovementLayer[]) {
            const group = units.filter(unit => unit.getMovementLayer() === layer)
            const taken = new Set<number>()
            const spots: WorldPoint[] = []
            // Skipping spots nobody can get to, such as a gap among trees.
            for (let tries = 0; spots.length < group.length && tries < group.length * 5; tries++) {
                const found = this.scene.navigation.findFreeSpot(point.x, point.y, FORMATION_SPACING, taken, layer)
                if (!found) break
                for (const cell of found.cells) taken.add(cell)
                if (this.scene.navigation.canReach(group[0], found, layer)) spots.push(found)
            }
            group.sort((a, b) => distance(a, point) - distance(b, point))
            for (const unit of group) {
                let best = -1
                for (let i = 0; i < spots.length; i++)
                    if (best < 0 || distance(unit, spots[i]) < distance(unit, spots[best])) best = i
                result.push({ unit, spot: best < 0 ? point : spots.splice(best, 1)[0] })
            }
        }
        return result
    }

    private stop(): void {
        for (const unit of this.getSelectedUnits()) {
            // A unit on a tower stays there.
            if (unit instanceof RangedUnit && unit.onRangedBuildingPostion) continue
            unit.resumeOrder = undefined
            unit.changeToIdleState()
        }
    }

    // ---------------------------------------------------------------- keys
    private onKeyDown(event: KeyboardEvent): void {
        const digit = /^Digit([1-9])$/.exec(event.code)
        if (digit) return this.useGroup(Number(digit[1]), event)
        if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
        if (event.code === "KeyA") this.setAttackMove(this.getSelectedUnits().length > 0)
        else if (event.code === "KeyS") this.stop()
        else if (event.code === "Escape") {
            if (this.attackMoveArmed) this.setAttackMove(false)
            else this.select([])
        }
    }

    private useGroup(key: number, event: KeyboardEvent): void {
        if (event.ctrlKey || event.altKey || event.metaKey) {
            // Not a browser shortcut here.
            event.preventDefault()
            const units = this.getSelectedUnits()
            if (units.length > 0) this.groups.set(key, units)
            return
        }
        const units = (this.groups.get(key) ?? []).filter(unit => unit.active && this.isOwn(unit))
        if (units.length === 0) return
        this.select(units)
        const now = this.scene.time.now
        if (this.lastGroup.key === key && now - this.lastGroup.time < DOUBLE_TIME) {
            const focus = this.getFocus()!
            this.scene.cameras.main.centerOn(focus.x, focus.y)
        }
        this.lastGroup = { key, time: now }
    }

    private setAttackMove(armed: boolean): void {
        this.attackMoveArmed = armed
        this.scene.input.setDefaultCursor(armed ? "crosshair" : "default")
    }

    // ---------------------------------------------------------------- selection
    private select(entities: Entity[]): void {
        for (const entity of this.selection)
            if (entity.active && !entities.includes(entity)) entity.hideHpBar()
        for (const entity of entities) entity.showHpBar()
        this.selection = entities
        if (this.getSelectedUnits().length === 0) this.setAttackMove(false)
    }

    private factionOf(entity: Entity): number | undefined {
        return entity instanceof Unit || entity instanceof Building ? entity.factionId : undefined
    }

    private isOwn(entity: Entity): boolean {
        return this.factionOf(entity) === this.scene.fog.player
    }

    private canFight(unit: Unit): boolean {
        return !(unit instanceof Pawn) && !(unit instanceof Monk)
    }

    private ownUnits(): Unit[] {
        return this.scene.gamePhysics.getFaction(this.scene.fog.player).units.getChildren().filter(unit => unit.active) as Unit[]
    }

    private ownBuildings(): Building[] {
        return this.scene.gamePhysics.getFaction(this.scene.fog.player).buildings.getChildren().filter(b => b.active) as Building[]
    }

    /** The topmost entity drawn under the mouse, else a unit very close to it. */
    private entityAt(pointer: Phaser.Input.Pointer): Entity | undefined {
        const hits = (this.scene.input.hitTestPointer(pointer) as Phaser.GameObjects.GameObject[])
            .filter((object): object is Entity => object instanceof Entity && object.active && object.visible)
        if (hits.length > 0) return hits.sort((a, b) => b.depth - a.depth || b.y - a.y)[0]
        const world = pointer.positionToCamera(this.scene.cameras.main) as Phaser.Math.Vector2
        let closest: Unit | undefined
        let best = PICK_RADIUS
        for (const faction of this.scene.gamePhysics.factions.filter(Boolean)) {
            for (const object of faction.units.getChildren()) {
                const unit = object as Unit
                const distance = Math.hypot(unit.x - world.x, unit.y - world.y)
                if (unit.active && unit.visible && distance < best) {
                    closest = unit
                    best = distance
                }
            }
        }
        return closest
    }

    // ---------------------------------------------------------------- drawing
    private drawSelection(): void {
        this.rings.clear()
        for (const entity of this.selection) {
            const body = entity.body as Phaser.Physics.Arcade.Body | null
            if (!body) continue
            const building = entity instanceof Building
            const width = building ? body.width * 1.05 : Math.max(36, body.width * 0.9)
            const y = building ? body.bottom - body.height * 0.2 : body.center.y + body.height * 0.4
            this.rings.lineStyle(2, this.isOwn(entity) ? OWN_COLOUR : OTHER_COLOUR, 0.95)
            this.rings.strokeEllipse(body.center.x, y, width, width * 0.4)
        }
    }

    private drawDragBox(): void {
        this.box.clear()
        const start = this.dragStart
        if (!start) return
        const pointer = this.scene.input.activePointer
        if (Math.hypot(pointer.x - start.screen.x, pointer.y - start.screen.y) < CLICK_SLOP) return
        const end = pointer.positionToCamera(this.scene.cameras.main) as Phaser.Math.Vector2
        const x = Math.min(start.world.x, end.x), y = Math.min(start.world.y, end.y)
        const width = Math.abs(end.x - start.world.x), height = Math.abs(end.y - start.world.y)
        this.box.fillStyle(OWN_COLOUR, 0.12).fillRect(x, y, width, height)
        this.box.lineStyle(1.5 / this.scene.cameras.main.zoom, OWN_COLOUR, 1).strokeRect(x, y, width, height)
    }

    /** A ring that closes on the place of an order. */
    private flash(point: WorldPoint, colour: number): void {
        const ring = this.scene.add.circle(point.x, point.y, 22).setStrokeStyle(3, colour).setDepth(DEPTH.SELECTION_BOX)
        this.scene.tweens.add({ targets: ring, scale: 0.2, alpha: 0, duration: 450, onComplete: () => ring.destroy() })
    }

    /** The box at the bottom left: what is selected. */
    private refreshPanel(): void {
        const counts = new Map<string, number>()
        for (const entity of this.selection) counts.set(entity.constructor.name, (counts.get(entity.constructor.name) ?? 0) + 1)
        let text = ""
        if (this.selection.length > 0) {
            const list = [...counts].map(([name, count]) => `${count} ${name}`).join(", ")
            const own = this.isOwn(this.selection[0])
            text = `${own ? "Đang chọn" : "Đang xem (không điều khiển được)"}: ${list}`
            if (this.attackMoveArmed) text += "\nTẤN CÔNG DI CHUYỂN: bấm vào đích"
            else if (own && this.getSelectedUnits().length > 0) text += "\nChuột phải: đi / đánh · A: tấn công di chuyển · S: dừng"
        }
        if (text === this.panelText) return
        this.panelText = text
        this.panel ??= createPanel("left:10px;bottom:10px;padding:6px 10px;white-space:pre;line-height:1.5;pointer-events:none")
        this.panel.textContent = text
        this.panel.style.display = text ? "block" : "none"
    }
}
