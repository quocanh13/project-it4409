import * as Phaser from "phaser"
import { Entity } from "../entities/Entity";
import { Unit } from "../entities/units/Unit";
import { BUILD_RANGE, ENEMY_BUILD_DISTANCE, MAX_ZOOM, MIN_ZOOM, SHORE_BUILD_RANGE, SHORE_DISTANCE } from "../configs/game";
import { EntityInfoPanel } from "../ui/EntityInfoPanel";
import { GameHUD } from "../ui/GameHUD";
import { WorldIndicators } from "../ui/WorldIndicators";
import {
    BUILDING_GROUND_FOOTPRINT,
    PLACEABLE_BUILDINGS,
    PlaceableBuildingType
} from "../configs/buildable";
import { createPlaceableBuilding, getFactionBuildingColor } from "../placement/BuildingFactory";
import { Building } from "../entities/buildings/Building";
import { RangedBuilding } from "../entities/buildings/RangedBuilding";
import { Castle } from "../entities/buildings/Castle";
import { RangedUnit } from "../entities/units/RangedUnit";
import { REFUSALS } from "../configs/refusals";
import { RIGHT_DRAG_DISTANCE } from "../camera/CameraController";
import type { UnitType } from "../types/units";
import type { GameScene } from "./GameScene";

const ZOOM_STEP = 0.1
/** How close (ms) two clicks on the same entity must be to count as a double click. */
const DOUBLE_CLICK_MS = 300
/** Ignore small cursor drift during a quick click before starting a selection box. */
const BOX_SELECT_MIN_DRAG = 12
const BOX_SELECT_MIN_HOLD_MS = 120
/** Depth of the selection rectangle, above everything else in the world. */
const BOX_SELECT_DEPTH = 10000

/** A left press on the world or an entity: a click when it ends without moving, a box selection when it drags. */
interface LeftGesture {
    /** The entity under the pointer when the gesture began, if any. */
    entity?: Entity
    startScreenX: number
    startScreenY: number
    startTime: number
}

interface BoxSelect {
    startScreenX: number
    startScreenY: number
    graphics: Phaser.GameObjects.Graphics
}

export class GameController{
    /** Own units kept selected until the player changes or cancels the selection. */
    private selectedUnits: Unit[] = []
    private hpBarEntity?: Entity
    private focus?: Unit
    /** The entity and time of the last click, to tell a double click from two single ones. */
    private lastClick?: { entity: Entity, time: number }
    /** The left button is down on the world, but it is not yet a box selection. */
    private leftGesture?: LeftGesture
    /** Where the right button went down on the world, until it moves far enough to drag the camera. */
    private rightPress?: { x: number, y: number }
    /** The rectangle drawn while the left button drags over the world. */
    private boxSelect?: BoxSelect
    /** The building chosen in the build menu, waiting for a click on the map. */
    private selectedBuilding?: PlaceableBuildingType
    /** The box under the pointer that shows where the chosen building would go. */
    private placementPreview?: Phaser.GameObjects.Graphics
    /** Beside the preview: why the building cannot go there. */
    private placementReason?: Phaser.GameObjects.Text

    getFocus(): { x: number, y: number } | undefined {
        return this.focus?.active ? { x: this.focus.x, y: this.focus.y } : undefined
    }
    private entityInfoPanel = new EntityInfoPanel()
    private hud = new GameHUD(type => this.toggleBuildingSelection(type),
        onTop => { (this.scene as GameScene).unitsOnTop = onTop },
        type => this.toggleUnitType(type))
    private indicators: WorldIndicators


    constructor(
        private scene: Phaser.Scene
    ){
        this.indicators = new WorldIndicators(scene)
        // The right button cancels the selection and drags the camera instead of opening the browser menu.
        this.scene.input.mouse?.disableContextMenu()

        this.scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.onPointerDown(pointer))
        this.scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.onPointerMove(pointer))
        this.scene.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (pointer.button === 0) this.finishLeftGesture(pointer)
            else if (pointer.button === 2) this.finishRightPress(pointer)
        })
        this.scene.input.on('pointerupoutside', (pointer: Phaser.Input.Pointer) => {
            if (pointer.button === 0) this.finishLeftGesture(pointer)
            else if (pointer.button === 2) this.rightPress = undefined
        })

        this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.destroyBoxSelect()
            this.destroyPlacementPreview()
            this.entityInfoPanel.destroy()
            this.hud.destroy()
            this.indicators.destroy()
        })

        this.scene.input.on(
            'wheel',
            (
                _pointer: Phaser.Input.Pointer,
                _currentlyOver: Phaser.GameObjects.GameObject[],
                _deltaX: number,
                deltaY: number
            ) => this.handleZoom(deltaY)
        )
    }

    private onPointerDown(pointer: Phaser.Input.Pointer){
        if (this.isUIEvent(pointer)) return
        if (pointer.button === 2) {
            this.rightPress = { x: pointer.x, y: pointer.y }
            return
        }
        if (pointer.button !== 0) return
        this.beginLeftGesture(pointer)
    }

    /** A right click only cancels the selection, anywhere it lands. When the button dragged the camera (see
     * CameraController) the selection stays. */
    private finishRightPress(pointer: Phaser.Input.Pointer){
        this.checkRightDrag(pointer)
        if (!this.rightPress) return
        this.rightPress = undefined
        this.lastClick = undefined
        this.cancelBuildingSelection()
        this.cancelSelection()
    }

    private checkRightDrag(pointer: Phaser.Input.Pointer){
        const press = this.rightPress
        if (press && Math.hypot(pointer.x - press.x, pointer.y - press.y) > RIGHT_DRAG_DISTANCE) this.rightPress = undefined
    }

    private onPointerMove(pointer: Phaser.Input.Pointer){
        this.checkRightDrag(pointer)
        if (this.isUIEvent(pointer)) {
            this.hidePlacementPreview()
            return
        }
        // While a building is chosen the pointer only previews where it would go.
        if (this.selectedBuilding) {
            this.updatePlacementPreview(pointer)
            return
        }
        const gesture = this.leftGesture
        if (!gesture) return
        // The button was released somewhere the scene did not hear it from.
        if (!pointer.leftButtonDown()) {
            this.finishLeftGesture(pointer)
            return
        }
        if (!this.boxSelect) {
            if (!this.isBoxDrag(gesture, pointer)) return
            this.hideEntityDetails()
            this.boxSelect = {
                startScreenX: gesture.startScreenX,
                startScreenY: gesture.startScreenY,
                graphics: this.scene.add.graphics().setDepth(BOX_SELECT_DEPTH)
            }
        }
        this.drawBox(this.boxSelect, pointer)
    }

    private isBoxDrag(gesture: LeftGesture, pointer: Phaser.Input.Pointer): boolean {
        return this.scene.time.now - gesture.startTime >= BOX_SELECT_MIN_HOLD_MS &&
            Phaser.Math.Distance.Between(pointer.x, pointer.y,
                gesture.startScreenX, gesture.startScreenY) > BOX_SELECT_MIN_DRAG
    }

    private handleZoom(deltaY: number){
        // On a map the camera controller zooms.
        if((this.scene as GameScene).cameraController) return
        const camera = this.scene.cameras.main
        const direction = deltaY > 0 ? -1 : 1
        const zoom = Phaser.Math.Clamp(
            Math.round((camera.zoom + direction * ZOOM_STEP) * 100) / 100,
            MIN_ZOOM,
            MAX_ZOOM
        )
        if(zoom === camera.zoom) return
        camera.setZoom(zoom)
    }

    // ---------------------------------------------------------------- left button: select
    /** Called by an entity that was pressed with the left button. */
    handleEntityPointerDown(entity: Entity, pointer: Phaser.Input.Pointer){
        if (pointer.button !== 0) return
        this.beginLeftGesture(pointer, entity)
    }

    private beginLeftGesture(pointer: Phaser.Input.Pointer, entity?: Entity){
        // No text/image dragging of the browser while the left button selects.
        pointer.event?.preventDefault()
        this.destroyBoxSelect()
        this.leftGesture = {
            entity,
            startScreenX: pointer.x,
            startScreenY: pointer.y,
            startTime: this.scene.time.now
        }
    }

    private drawBox(box: BoxSelect, pointer: Phaser.Input.Pointer){
        const camera = this.scene.cameras.main
        const start = camera.getWorldPoint(box.startScreenX, box.startScreenY)
        const left = Math.min(start.x, pointer.worldX)
        const top = Math.min(start.y, pointer.worldY)
        const width = Math.abs(pointer.worldX - start.x)
        const height = Math.abs(pointer.worldY - start.y)
        box.graphics.clear()
        box.graphics.fillStyle(0x4da3ff, 0.12)
        box.graphics.fillRect(left, top, width, height)
        box.graphics.lineStyle(2 / camera.zoom, 0x4da3ff, 0.9)
        box.graphics.strokeRect(left, top, width, height)
    }

    private finishLeftGesture(pointer: Phaser.Input.Pointer){
        if (this.isUIEvent(pointer)) {
            this.leftGesture = undefined
            this.destroyBoxSelect()
            return
        }
        const gesture = this.leftGesture
        // A press that began on the HUD does not place anything when it ends over the map.
        if (!gesture) return
        this.leftGesture = undefined

        // A click on the map places the chosen building instead of giving orders.
        if (this.selectedBuilding) {
            this.destroyBoxSelect()
            this.tryPlaceBuilding(pointer.worldX, pointer.worldY)
            return
        }

        const box = this.boxSelect
        this.boxSelect = undefined
        box?.graphics.destroy()
        if (this.isBoxDrag(gesture, pointer)) {
            this.selectUnitsInBox(box ?? gesture, pointer)
            return
        }

        if (gesture.entity) {
            this.clickEntity(gesture.entity)
            return
        }

        this.issueGroundMove(pointer)
    }

    /** Apply the newest destination when a ground click ends without turning into a drag. */
    private issueGroundMove(pointer: Phaser.Input.Pointer) {
        this.lastClick = undefined
        const selected = this.activeSelection()
        if (selected.length > 0) {
            this.moveGroup(selected, pointer.worldX, pointer.worldY)
            this.showCommandClick(pointer.worldX, pointer.worldY)
        }
        this.hideEntityDetails()
    }

    /** Sends all the units to the same point (x, y): units may stand on top of each other. */
    private moveGroup(units: Unit[], x: number, y: number) {
        // Online the order is played by every page at the same step (see OnlineGame).
        const online = (this.scene as GameScene).online
        if (online) return online.move(units, x, y)
        this.executeMove(units, x, y)
    }

    /** Carries out moveGroup: offline at once, online when the order's turn is played. */
    executeMove(units: Unit[], x: number, y: number) {
        // Who is on a boat goes where the boat goes. A boat that is sent to land puts them ashore there, it needs to
        // know the point itself.
        units = units.filter(unit => unit.active && !unit.getBoat())
        const { gameMap } = this.scene as GameScene
        if (!gameMap.isWater(x, y)) {
            for (const boat of units) if (boat.getMovementLayer() === "water") boat.orderMove(x, y)
            units = units.filter(unit => unit.getMovementLayer() !== "water")
        }
        for (const unit of units) unit.orderMove(x, y)
    }

    /** Four inward arrows confirm an order at the clicked point, like an RTS move marker. */
    private showCommandClick(x: number, y: number) {
        const marker = this.scene.add.graphics().setDepth(BOX_SELECT_DEPTH)
        const zoom = this.scene.cameras.main.zoom
        const size = 1 / zoom
        const arrows = [
            [0, -7, -6, -18, 6, -18],
            [7, 0, 18, -6, 18, 6],
            [0, 7, 6, 18, -6, 18],
            [-7, 0, -18, 6, -18, -6],
        ]
        for (const [tipX, tipY, backAX, backAY, backBX, backBY] of arrows) {
            marker.fillStyle(0x3a1720, 0.85)
            marker.fillTriangle(tipX * size, tipY * size,
                backAX * size * 1.14, backAY * size * 1.14,
                backBX * size * 1.14, backBY * size * 1.14)
            marker.fillStyle(0xff5a48, 1)
            marker.fillTriangle(tipX * size, tipY * size,
                backAX * size, backAY * size,
                backBX * size, backBY * size)
        }
        marker.fillStyle(0xffdfb0, 1)
        marker.fillCircle(0, 0, 2.5 * size)
        marker.setPosition(x, y)
        marker.setScale(1.5)
        this.scene.tweens.add({ targets: marker, alpha: 0, scale: 0.8, delay: 150, duration: 950,
            ease: 'Cubic.easeOut',
            onComplete: () => marker.destroy() })
    }

    private selectUnitsInBox(box: Pick<LeftGesture, 'startScreenX' | 'startScreenY'>, pointer: Phaser.Input.Pointer){
        const camera = this.scene.cameras.main
        const start = camera.getWorldPoint(box.startScreenX, box.startScreenY)
        const rectangle = new Phaser.Geom.Rectangle(
            Math.min(start.x, pointer.worldX),
            Math.min(start.y, pointer.worldY),
            Math.abs(pointer.worldX - start.x),
            Math.abs(pointer.worldY - start.y)
        )

        // A new box selection replaces the old one. Only own units can be selected.
        this.setSelection(this.selectableUnits().filter(unit =>
            Phaser.Geom.Intersects.RectangleToRectangle(rectangle, unit.getBounds())))
    }

    private destroyBoxSelect(){
        this.boxSelect?.graphics.destroy()
        this.boxSelect = undefined
    }

    // ---------------------------------------------------------------- buildings: choose and place
    /** The build menu calls this: the same building again cancels the choice, another one replaces it. */
    private toggleBuildingSelection(type: PlaceableBuildingType){
        this.selectedBuilding = this.selectedBuilding === type ? undefined : type
        this.hud.setSelectedBuilding(this.selectedBuilding ?? null)
        if (!this.selectedBuilding) this.destroyPlacementPreview()
        // The next click is for the building, not for the selected units.
        this.cancelSelection()
    }

    private cancelBuildingSelection(){
        if (!this.selectedBuilding) return
        this.selectedBuilding = undefined
        this.hud.setSelectedBuilding(null)
        this.destroyPlacementPreview()
    }

    /** The ground area of a building whose feet stand on (x, y). */
    private buildingGround(config: { size: { width: number, height: number } }, x: number, y: number){
        const width = config.size.width * BUILDING_GROUND_FOOTPRINT.width
        const height = config.size.height * BUILDING_GROUND_FOOTPRINT.height
        return { left: x - width / 2, top: y - height, width, height }
    }

    private canPlace(config: { size: { width: number, height: number } }, x: number, y: number): boolean {
        const gameScene = this.scene as GameScene
        if (!gameScene.gameMap) return false
        const area = this.buildingGround(config, x, y)
        // canPlaceObject takes the rectangle by its centre.
        return gameScene.gameMap.canPlaceObject(
            area.left + area.width / 2,
            area.top + area.height / 2,
            area.width,
            area.height
        )
    }

    /** The room (px) between the ground of a new building and a standing one as it is drawn; 0 when they touch. */
    private roomBetween(area: { left: number, top: number, width: number, height: number }, building: Building): number {
        const x = Math.abs(area.left + area.width / 2 - building.x) - (area.width + building.getWidth()) / 2
        const y = Math.abs(area.top + area.height / 2 - building.y) - (area.height + building.getHeight()) / 2
        return Math.hypot(Math.max(0, x), Math.max(0, y))
    }

    /** Why a faction cannot have a building with its feet on (x, y), whatever it costs: the ground is taken, none of its
     * finished buildings is within BUILD_RANGE, or one of another player is too near. A fish hut may stand on the
     * shore farther away, where one can walk from a castle of its owner. */
    private siteProblem(type: PlaceableBuildingType, x: number, y: number, factionId: number): "PLACE" | "FAR" | "SHORE" | "ENEMY_NEAR" | undefined {
        if (!this.canPlace(PLACEABLE_BUILDINGS[type], x, y)) return "PLACE"
        const { gameMap } = this.scene as GameScene
        const onShore = type === "FISH_HUT" && gameMap.nearestStand(x, y, "water", SHORE_DISTANCE) !== undefined
        const area = this.buildingGround(PLACEABLE_BUILDINGS[type], x, y)
        let nearOwn = false
        for (const faction of (this.scene as GameScene).gamePhysics.factions) {
            if (!faction) continue
            for (const object of faction.buildings.getChildren()) {
                const building = object as Building
                if (!building.active) continue
                const distance = Phaser.Math.Distance.Between(x, y, building.x, building.y)
                if (faction.factionId !== factionId) {
                    if (distance < ENEMY_BUILD_DISTANCE) return "ENEMY_NEAR"
                } else if (building.isBuilt() && this.roomBetween(area, building) <= BUILD_RANGE) nearOwn = true
                else if (onShore && distance <= SHORE_BUILD_RANGE && building.isBuilt() && building instanceof Castle
                    && gameMap.canReach(building.x, building.y + building.getHeight() / 2, x, y, "land")) nearOwn = true
            }
        }
        if (nearOwn) return undefined
        return type === "FISH_HUT" ? "SHORE" : "FAR"
    }

    /** Places the chosen building with its feet on (x, y), if the ground is free and the faction can pay. */
    private tryPlaceBuilding(x: number, y: number){
        const type = this.selectedBuilding
        if (!type) return
        const gameScene = this.scene as GameScene
        if (!gameScene.gameMap || !gameScene.gameState) return
        if (this.siteProblem(type, x, y, gameScene.gameState.factionId)) return
        // Online the order is played by every page at the same step (see OnlineGame), which checks again.
        if (gameScene.online) return gameScene.online.build(type, x, y)
        this.placeBuilding(type, x, y, gameScene.gameState.factionId)
    }

    /** Builds `type` with its feet on (x, y) for a faction, if the ground is free and it can pay: "OK", or
     * why not. The building then takes its time until it is finished. */
    placeBuilding(type: PlaceableBuildingType, x: number, y: number, factionId: number): string {
        const gameScene = this.scene as GameScene
        const config = PLACEABLE_BUILDINGS[type]
        if (!config) return "CANT_BUILD"
        const gameState = gameScene.gameStateOf(factionId)
        if (!gameScene.gameMap || !gameState) return "PLACE"
        const problem = this.siteProblem(type, x, y, factionId)
        if (problem) return problem
        const missing = gameState.canBuild(config.properties)
        if (missing !== "OK") return missing

        gameState.reserveBuilding(config.properties)
        const altitudeLevel = gameScene.gameMap.getAltitudeLevelAt(x, y)
        // Sprites are centred: lift the centre so that the feet stand on the clicked point.
        createPlaceableBuilding(
            gameScene,
            type,
            x,
            y - config.size.height / 2,
            altitudeLevel,
            factionId,
            getFactionBuildingColor(factionId)
        ).startConstruction(config.properties.BUILD_TIME)
        // The new building blocks paths at once, not at the next periodic sync.
        gameScene.gameMap.syncObstacles(gameScene.time.now, true)
        return "OK"
    }

    private updatePlacementPreview(pointer: Phaser.Input.Pointer){
        const type = this.selectedBuilding
        if (!type) return
        const gameScene = this.scene as GameScene
        if (!gameScene.gameMap || !gameScene.gameState) return
        const config = PLACEABLE_BUILDINGS[type]
        const missing = gameScene.gameState.canBuild(config.properties)
        const problem = this.siteProblem(type, pointer.worldX, pointer.worldY, gameScene.gameState.factionId)
            ?? (missing === "OK" ? undefined : missing)
        const area = this.buildingGround(config, pointer.worldX, pointer.worldY)
        const color = problem ? 0xd45454 : 0x54d46a
        const graphics = this.placementPreview ?? this.scene.add.graphics().setDepth(BOX_SELECT_DEPTH)
        this.placementPreview = graphics
        graphics.clear().setVisible(true)
        graphics.fillStyle(color, 0.2)
        graphics.fillRect(area.left, area.top, area.width, area.height)
        graphics.lineStyle(2 / this.scene.cameras.main.zoom, color, 0.95)
        graphics.strokeRect(area.left, area.top, area.width, area.height)
        this.placementReason ??= this.scene.add.text(0, 0, "", {
            fontFamily: '"Segoe UI", Arial, sans-serif', fontSize: "15px", color: "#ffd9d0",
            backgroundColor: "#241a14dd", padding: { x: 6, y: 3 }
        }).setOrigin(0.5, 1).setDepth(BOX_SELECT_DEPTH)
        this.placementReason.setText(problem ? REFUSALS[problem] : "").setVisible(problem !== undefined)
            .setPosition(area.left + area.width / 2, area.top - 4).setScale(1 / this.scene.cameras.main.zoom)
    }

    private hidePlacementPreview(){
        this.placementPreview?.setVisible(false)
        this.placementReason?.setVisible(false)
    }

    private destroyPlacementPreview(){
        this.placementPreview?.destroy()
        this.placementReason?.destroy()
        this.placementPreview = this.placementReason = undefined
    }

    // ---------------------------------------------------------------- left click on an entity
    /**
     * With units selected, a left click on another entity is an order for those that can do something with it (see
     * unitsFor), and they stay selected. Otherwise a click on an own unit selects it. A double click shows the HP bar
     * and the info panel.
     */
    private clickEntity(entity: Entity){
        // Who is on a boat goes with it: a click on them is one on the boat.
        if (entity instanceof Unit) entity = entity.getBoat() ?? entity
        const now = this.scene.time.now
        const doubleClick = this.lastClick?.entity === entity && now - this.lastClick.time <= DOUBLE_CLICK_MS
        if (doubleClick) {
            this.lastClick = undefined
            this.showEntityDetails(entity)
            return
        }
        this.lastClick = { entity, time: now }

        const selected = this.activeSelection()
        const gameScene = this.scene as GameScene
        const ordered = this.unitsFor(entity, selected, gameScene.gameState.factionId)
        this.hideEntityDetails()
        if (ordered.length === 0) {
            if (entity instanceof Unit && entity.factionId === gameScene.gameState.factionId && !selected.includes(entity))
                this.setSelection([entity])
            return
        }
        this.showCommandClick(entity.x, entity.y)
        // Online the order is played by every page at the same step (see OnlineGame).
        if (gameScene.online) gameScene.online.target(ordered, entity)
        else for (const unit of ordered) unit.orderTarget(entity)
    }

    /** The selected units that a click on the entity is an order for: all of them for what is not their own; of the own
     * side, those that get on a boat or on a tower, and healers for a wounded unit. */
    private unitsFor(entity: Entity, selected: Unit[], factionId: number): Unit[] {
        if (entity instanceof Building && entity.factionId === factionId)
            return entity instanceof RangedBuilding ? selected.filter(unit => unit instanceof RangedUnit) : []
        if (!(entity instanceof Unit) || entity.factionId !== factionId) return selected
        const boarding = selected.filter(unit => unit.canBoard(entity))
        if (boarding.length > 0) return boarding
        const heals = !entity.isFullHp() && !selected.includes(entity) && selected.every(unit => unit.isHealer())
        return heals ? selected : []
    }

    // ---------------------------------------------------------------- selection helpers
    private activeSelection(): Unit[] {
        this.selectedUnits = this.selectedUnits.filter(unit => unit.active && !unit.getBoat())
        return this.selectedUnits
    }

    private setSelection(units: Unit[]){
        this.selectedUnits = units.filter(unit => unit.active && !unit.getBoat())
        this.focus = this.selectedUnits[this.selectedUnits.length - 1]
    }

    /** The player's own units, but those on a boat: they go where it goes. */
    private selectableUnits(): Unit[] {
        const { gamePhysics, gameState } = this.scene as GameScene
        const units = gamePhysics.factions[gameState.factionId]?.units.getChildren() as Unit[] | undefined
        return units?.filter(unit => unit.active && !unit.getBoat()) ?? []
    }

    /** The unit type buttons call this: with units of the type selected, even one, they all leave the selection;
     * with none, all the player has join it. The units of other types stay as they are. */
    private toggleUnitType(type: UnitType){
        // The next click is for the units, not for a building.
        this.cancelBuildingSelection()
        const selected = this.activeSelection()
        const others = selected.filter(unit => unit.getUnitType() !== type)
        this.setSelection(others.length < selected.length ? others
            : [...selected, ...this.selectableUnits().filter(unit => unit.getUnitType() === type)])
    }

    private cancelSelection(){
        this.setSelection([])
    }

    /** HP bar and info panel, shown on a double click. Keeps the units selected. */
    private showEntityDetails(entity: Entity) {
        this.hideHpBar()
        entity.showHpBar()
        this.hpBarEntity = entity
        this.entityInfoPanel.show(entity, (this.scene as GameScene).gameState)
    }

    private hideEntityDetails(){
        this.hideHpBar()
        this.entityInfoPanel.hide()
    }

    private hideHpBar(){
        this.hpBarEntity?.hideHpBar()
        this.hpBarEntity = undefined
    }

    update(): void {
        const gameScene = this.scene as GameScene
        if (!gameScene.gameState) return
        const selected = this.activeSelection()
        this.hud.update(gameScene.gameState, this.selectableUnits(), selected)
        this.indicators.update(gameScene.gamePhysics, selected, this.hpBarEntity)
        this.entityInfoPanel.refresh()
    }

    private isUIEvent(pointer: Phaser.Input.Pointer): boolean {
        const target = pointer.event?.target
        return target instanceof Element && Boolean(target.closest('[data-game-ui], [data-panel], .entity-info-overlay'))
    }
}
