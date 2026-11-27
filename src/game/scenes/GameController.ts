import * as Phaser from 'phaser'
import { Entity } from '../entities/Entity'
import { CombatEntity } from '../entities/CombatEntity'
import { Building } from '../entities/buildings/Building'
import { Resource } from '../entities/resources/Resource'
import { Unit } from '../entities/units/Unit'
import { Monk } from '../entities/units/soldiers/Monk'
import { Pawn } from '../entities/units/soldiers/Pawn'
import { BuildingPanel } from '../ui/BuildingPanel'
import { CommandDeck, TargetCommand } from '../ui/CommandDeck'
import { Minimap } from '../ui/Minimap'
import type { GameScene } from './GameScene'

const DRAG_THRESHOLD = 6

export class GameController {
    private selected?: Entity
    private units: Unit[] = []
    private command?: TargetCommand
    private drag?: { x: number, y: number, screenX: number, screenY: number, entity?: Entity }
    private nextMinimapUpdate = 0
    private readonly marks: Phaser.GameObjects.Graphics

    constructor(
        private readonly scene: GameScene,
        private readonly deck: CommandDeck,
        private readonly production: BuildingPanel,
        private readonly minimap: Minimap
    ) {
        this.marks = scene.add.graphics().setDepth(950)
        scene.input.mouse?.disableContextMenu()
        scene.input.on('pointerdown', this.onPointerDown, this)
        scene.input.on('pointerup', this.onPointerUp, this)
        scene.input.on('pointerupoutside', this.cancelDrag, this)
        scene.input.on('gameout', this.cancelDrag, this)
        scene.input.keyboard?.on('keydown', this.onKeyDown, this)
        scene.events.once('shutdown', () => {
            scene.input.keyboard?.off('keydown', this.onKeyDown, this)
            scene.game.canvas.style.cursor = ''
        })
    }

    private get faction(): number {
        return this.scene.gameState.factionId
    }

    setCommand(command?: TargetCommand): void {
        if (command && !this.units.some(unit => unit.active &&
            (command === 'move' || (command === 'heal' ? unit instanceof Monk : !(unit instanceof Monk || unit instanceof Pawn))))) return
        this.cancelDrag()
        this.command = this.command === command ? undefined : command
        this.deck.setCommand(this.command, this.units.length > 0, Boolean(this.selected))
        this.scene.game.canvas.style.cursor = this.command ? 'crosshair' : ''
    }

    clearSelection(): void {
        this.setSelection()
    }

    update(): void {
        if (this.units.some(unit => !unit.active)) this.selectUnits(this.units.filter(unit => unit.active))
        else if (this.selected && !this.selected.active) this.clearSelection()

        this.marks.clear()
        this.marks.lineStyle(2, 0xffdb78, 1)
        for (const unit of this.units) {
            const body = unit.body as Phaser.Physics.Arcade.Body
            this.marks.strokeEllipse(body.center.x, body.bottom - 3, unit.getWidth() * 0.85, 14)
        }
        const pointer = this.scene.input.activePointer
        if (this.drag && this.isDrag(pointer)) {
            pointer.updateWorldPoint(this.scene.cameras.main)
            const rect = this.dragRect(pointer)
            this.marks.fillStyle(0x8bd8ff, 0.18).fillRect(rect.x, rect.y, rect.width, rect.height)
            this.marks.lineStyle(1 / this.scene.cameras.main.zoom, 0x8bd8ff, 1).strokeRect(rect.x, rect.y, rect.width, rect.height)
        }

        this.deck.refreshHealth()
        if (this.scene.time.now >= this.nextMinimapUpdate) {
            this.nextMinimapUpdate = this.scene.time.now + 100
            const entities = this.scene.gamePhysics.factions.flatMap(faction => faction.entities.getChildren() as Entity[])
            const resources = this.scene.gamePhysics.resources.getChildren() as Entity[]
            this.minimap.update(resources.concat(entities), this.units, this.selected)
        }
    }

    private onPointerDown(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
        const entity = over.find(object => object instanceof Entity) as Entity | undefined
        pointer.updateWorldPoint(this.scene.cameras.main)
        if (pointer.button === 2) {
            this.setCommand()
            if (!entity || !this.useAbility(entity)) this.move(pointer.worldX, pointer.worldY)
        } else if (pointer.button === 0) {
            if (this.command === 'move') {
                this.move(pointer.worldX, pointer.worldY)
                this.setCommand()
            } else if (this.command) {
                if (entity && this.useAbility(entity, this.command)) this.setCommand()
            } else {
                this.drag = { x: pointer.worldX, y: pointer.worldY, screenX: pointer.x, screenY: pointer.y, entity }
            }
        }
    }

    private onPointerUp(pointer: Phaser.Input.Pointer): void {
        if (!this.drag || pointer.button !== 0) return
        if (this.isDrag(pointer)) {
            pointer.updateWorldPoint(this.scene.cameras.main)
            const area = this.dragRect(pointer)
            const faction = this.scene.gamePhysics.getFaction(this.faction)
            const units = (faction.units.getChildren() as Unit[]).filter(unit => unit.active &&
                area.contains(unit.x, unit.y))
            this.selectUnits(units)
        } else {
            const entity = this.drag.entity
            if (entity instanceof Unit && entity.active && entity.factionId === this.faction)
                this.selectUnits([entity])
            else this.setSelection(entity?.active ? entity : undefined)
        }
    }

    private onKeyDown(event: KeyboardEvent): void {
        if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
        switch (event.code) {
            case 'KeyM': this.setCommand('move'); break
            case 'KeyA': this.setCommand('attack'); break
            case 'KeyH': this.setCommand('heal'); break
            case 'Escape':
                if (this.command) this.setCommand()
                else this.clearSelection()
                break
        }
    }

    private setSelection(entity?: Entity, units: Unit[] = []): void {
        if (this.selected?.active) this.selected.hideHpBar()
        entity?.showHpBar()
        this.selected = entity
        this.units = units
        this.deck.setSelection(entity, units)
        this.production.setBuilding(entity instanceof Building ? entity : undefined)
        this.setCommand()
    }

    private selectUnits(units: Unit[]): void {
        this.setSelection(units.length === 1 ? units[0] : undefined, units)
    }

    private useAbility(target: Entity, command?: 'attack' | 'heal'): boolean {
        let ordered = false
        for (const unit of this.units) {
            if (!unit.active || unit === target || !unit.isValidTarget(target)) continue
            const heal = unit instanceof Monk
            if (heal) {
                if (command === 'attack') continue
            } else if (command === 'heal' || !(target instanceof Resource ||
                (target instanceof CombatEntity && !unit.isAlly(target)))) {
                continue
            }
            if (command === 'attack' && target instanceof Resource) continue
            unit.changeToUseAbilityState(target, true, false)
            ordered = true
        }
        return ordered
    }

    private move(x: number, y: number): void {
        const spacing = this.units.length > 1 ? this.scene.map.cellSize * 1.25 : 0
        this.units.forEach((unit, index) => {
            if (!unit.active) return
            const angle = index / this.units.length * Math.PI * 2
            unit.changeToMoveSate(x + Math.cos(angle) * spacing, y + Math.sin(angle) * spacing)
        })
    }

    private cancelDrag(): void {
        this.drag = undefined
    }

    private isDrag(pointer: Phaser.Input.Pointer): boolean {
        return Boolean(this.drag &&
            Math.hypot(pointer.x - this.drag.screenX, pointer.y - this.drag.screenY) > DRAG_THRESHOLD)
    }

    private dragRect(pointer: Phaser.Input.Pointer): Phaser.Geom.Rectangle {
        const start = this.drag!
        return new Phaser.Geom.Rectangle(
            Math.min(start.x, pointer.worldX), Math.min(start.y, pointer.worldY),
            Math.abs(start.x - pointer.worldX), Math.abs(start.y - pointer.worldY)
        )
    }
}
