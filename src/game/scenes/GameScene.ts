import { Scene } from 'phaser';
import { UnitLoader } from '../loaders/unit';
import { TerrainLoader } from '../loaders/terrain';
import { BuildingLoader } from '../loaders/building';
import { ProjectileLoader } from '../loaders/projectile';
import { EffectLoader } from '../loaders/effect';
import { UILoader } from '../loaders/ui';
import { ResourceLoader } from '../loaders/resource';
import { EnemyLoader } from '../loaders/enemy';
import { Archer } from '../entities/units/Archer';
import { Warrior } from '../entities/units/Warrior';
import { ArcherArrow } from '../entities/projectiles/ArcherArrow';
import { Monk } from '../entities/units/Monk';
import { Unit } from '../entities/units/Units';
import { Lancer } from '../entities/units/Lancer';
import { Pawn } from '../entities/units/Pawn';
import { Archery } from '../entities/buildings/Archery';
import { Entity } from '../entities/Entity';
import { Monastery } from '../entities/buildings/Monastery';
import { Barracks } from '../entities/buildings/Barracks';
import { House1 } from '../entities/buildings/House1';
import { Tower } from '../entities/buildings/Tower';
import { Castle } from '../entities/buildings/Castle';
import { Tree } from '../entities/resources/Tree';
import { Sheep } from '../entities/resources/Sheep';
import { Cave } from '../entities/enemies/Cave';
import { Bear } from '../entities/enemies/Bear';
import { Lizard } from '../entities/enemies/Lizard';
import { Snake } from '../entities/enemies/Snake';
import { Spider } from '../entities/enemies/Spider';
import { Turtle } from '../entities/enemies/Turtle';
import { BATTLEFIELD_HEIGHT, BATTLEFIELD_WIDTH, createBattlefield } from '../terrains/Battlefield';
import { Building } from '../entities/buildings/Building';
import { BuildingPanel, PRODUCTION_QUEUE_LIMIT, ProductionQueueItem } from '../ui/BuildingPanel';
import { GameHUD } from '../ui/GameHUD';
import { CommandDeck, TargetCommand } from '../ui/CommandDeck';
import { Minimap } from '../ui/Minimap';
import { ResourceStore } from '../economy/ResourceStore';
import { getProductionUnits, ProductionUnitConfig, ProductionUnitType } from '../configs/production';
import { CavebornUnit } from '../entities/enemies/CavebornUnit';
import { Resource } from '../entities/resources/Resource';

interface ProductionJob {
    building: Building
    unit: ProductionUnitConfig
    elapsed: number
}

export class GameScene extends Scene {
    projectiles!: Phaser.Physics.Arcade.Group
    entities!: Phaser.Physics.Arcade.Group
    selectedEntity?: Entity
    resourceStore!: ResourceStore
    buildingPanel!: BuildingPanel
    gameHud!: GameHUD
    commandDeck!: CommandDeck
    private minimap!: Minimap
    private targetCommand?: TargetCommand
    private productionQueue: ProductionJob[] = []
    private selectedUnits: Unit[] = []
    private selectionMarkers = new Map<Unit, Phaser.GameObjects.Graphics>()
    private selectionBox?: Phaser.GameObjects.Graphics
    private dragStart?: { x: number, y: number, entity?: Entity }

    constructor() {
        super('GameScene');
    }

    preload() {
        this.load.on('loaderror', (file: Phaser.Loader.File) => {
            console.error(
                'Failed to load:',
                file.key,
                file.src
            );
        });

        UnitLoader.loadSpritesheets(this)
        BuildingLoader.loadSpritesheets(this)
        ProjectileLoader.loadSpritesheets(this)
        EffectLoader.loadSpritesheets(this)
        UILoader.loadSpritesheets(this)
        ResourceLoader.loadSpritesheets(this)
        EnemyLoader.loadSpritesheets(this)
        TerrainLoader.loadSpritesheets(this)
    }

    create() {
        this.productionQueue = []
        this.clearUnitSelection()
        this.selectedEntity = undefined
        this.targetCommand = undefined

        this.projectiles = this.physics.add.group({
            classType: ArcherArrow,
            runChildUpdate: true
        })

        this.entities = this.physics.add.group({
            classType: Entity,
            runChildUpdate: true
        })

        this.physics.add.overlap(
            this.projectiles,
            this.entities,
            this.handleProjectileHit,
            undefined,
            this
        )

        TerrainLoader.createAnimation(this)
        UnitLoader.createAnimations(this)
        EffectLoader.createAnimations(this)
        ResourceLoader.createAnimations(this)
        EnemyLoader.createAnimations(this)

        const terrain = createBattlefield(this)
        this.physics.world.setBounds(0, 0, BATTLEFIELD_WIDTH, BATTLEFIELD_HEIGHT)
        this.cameras.main.setBounds(0, 0, BATTLEFIELD_WIDTH, BATTLEFIELD_HEIGHT)
        this.resizeCamera()
        this.cameras.main.centerOn(BATTLEFIELD_WIDTH / 2, BATTLEFIELD_HEIGHT / 2)
        this.scale.on('resize', this.resizeCamera, this)

        const overlay = document.createElement('div')
        overlay.className = 'battlefield-hud'
        this.game.canvas.parentElement!.append(overlay)
        this.resourceStore = new ResourceStore({ wood: 200, gold: 120, meat: 100 })
        this.gameHud = new GameHUD(
            overlay,
            this.resourceStore,
            () => this.getPopulation(),
            () => this.getPopulationLimit()
        )
        const bottom = document.createElement('div')
        bottom.className = 'battlefield-bottom'
        overlay.append(bottom)
        this.commandDeck = new CommandDeck(this, bottom, command => this.setTargetCommand(command), () => this.clearSelection())
        this.buildingPanel = new BuildingPanel(
            this,
            this.commandDeck.actions,
            this.resourceStore,
            (building, unitType) => this.produceUnit(building, unitType),
            (building) => this.getQueue(building)
        )
        this.minimap = new Minimap(bottom, terrain, BATTLEFIELD_WIDTH, BATTLEFIELD_HEIGHT, this.cameras.main)
        this.events.once('shutdown', () => {
            this.scale.off('resize', this.resizeCamera, this)
            this.input.keyboard?.off('keydown', this.handleCommandKey, this)
            this.gameHud.destroy()
            this.buildingPanel.destroy()
            overlay.remove()
            this.game.canvas.style.cursor = ''
            this.dragStart = undefined
        })
        this.selectionBox = this.add.graphics().setDepth(900).setVisible(false)
        this.input.mouse?.disableContextMenu()
        this.time.addEvent({
            delay: 250,
            loop: true,
            callback: this.tickProduction,
            callbackScope: this
        })

        this.input.on('pointerdown', this.handlePointerDown, this)
        this.input.on('pointermove', this.handlePointerMove, this)
        this.input.on('pointerup', this.handlePointerUp, this)
        this.input.on('pointerupoutside', this.cancelDrag, this)
        this.input.on('gameout', this.cancelDrag, this)
        this.input.keyboard?.on('keydown', this.handleCommandKey, this)

        new Archer(this, 300, 200, "BLACK")
        new Warrior(this, 700, 500, "BLACK")
        new Warrior(this, 600, 500, "RED")
        new Monk(this, 200, 200, "BLACK")
        new Lancer(this, 100, 100, "BLUE")
        new Pawn(this, 600, 600, "RED")
        new Archery(this, 380, 570, 'BLUE')
        new Monastery(this, 500, 650, "YELLOW")
        new Barracks(this, 300, 300, "PURPLE")
        new House1(this, 900, 300, "RED")
        new Tower(this, 900, 500, "BLUE")
        new Castle(this, 900, 700, "PURPLE")

        new Tree(this, 1000, 300, 0)
        new Sheep(this, 1100, 300)

        new Cave(this, 1350, 150)
        new Bear(this, 1100, 600)
        new Lizard(this, 1000, 700)
        new Snake(this, 1200, 700)
        new Spider(this, 1300, 700)
        new Turtle(this, 1150, 800)
        this.gameHud.refresh()
    }

    handleEntityClick(entity: Entity, pointer: Phaser.Input.Pointer): void {
        if (this.targetCommand) {
            this.applyTargetCommand(pointer, entity)
        } else {
            this.dragStart = { x: pointer.worldX, y: pointer.worldY, entity }
        }
    }

    private selectEntity(entity: Entity): void {
        if (entity instanceof Unit && !(entity instanceof CavebornUnit)) {
            this.selectUnits([entity])
            return
        }
        this.clearUnitSelection()
        this.selectedEntity = entity
        this.commandDeck.setSelection(entity)
        this.buildingPanel.setBuilding(entity instanceof Building ? entity : undefined)
    }

    handleEntityRightClick(entity: Entity, pointer: Phaser.Input.Pointer) {
        this.setTargetCommand()
        if (this.selectedUnits.length === 0) return
        if (entity instanceof Unit && !(entity instanceof CavebornUnit)) {
            const monks = this.selectedUnits.filter(unit => unit instanceof Monk && unit !== entity)
            if (monks.length) {
                monks.forEach(monk => monk.useAbility(entity))
                return
            }
            this.moveSelectedUnits(pointer.worldX, pointer.worldY)
            return
        }
        this.selectedUnits.forEach((unit) => unit.active && unit.useAbility(entity))
    }

    update() {
        if (this.selectedEntity && !this.selectedEntity.active) this.clearSelection()
        if (this.selectedUnits.some(unit => !unit.active)) this.selectUnits(this.selectedUnits)
        for (const [unit, marker] of this.selectionMarkers) {
            marker.setPosition(unit.x, unit.y + unit.getHeight() * 0.34)
        }
        this.commandDeck.refreshHealth()
        this.minimap.update(this.entities.getChildren() as Entity[], this.selectedUnits, this.selectedEntity)
    }

    private clearSelection() {
        this.selectedEntity = undefined
        this.targetCommand = undefined
        this.game.canvas.style.cursor = ''
        this.buildingPanel.setBuilding()
        this.clearUnitSelection()
        this.commandDeck.setSelection()
    }

    private selectUnits(units: Unit[]): void {
        this.selectedEntity = undefined
        this.targetCommand = undefined
        this.game.canvas.style.cursor = ''
        this.buildingPanel.setBuilding()
        this.selectedUnits = units.filter((unit) => unit.active)
        for (const marker of this.selectionMarkers.values()) marker.destroy()
        this.selectionMarkers.clear()
        for (const unit of this.selectedUnits) {
            const marker = this.add.graphics().setDepth(45)
            marker.lineStyle(2, 0xffd66b, 1)
            marker.fillStyle(0xffd66b, 0.18)
            marker.fillEllipse(0, 0, Math.max(34, unit.getWidth() * 0.85), 18)
            marker.strokeEllipse(0, 0, Math.max(34, unit.getWidth() * 0.85), 18)
            marker.setPosition(unit.x, unit.y + unit.getHeight() * 0.34)
            this.selectionMarkers.set(unit, marker)
        }
        this.commandDeck.setSelection(this.selectedUnits.length === 1 ? this.selectedUnits[0] : undefined, this.selectedUnits)
    }

    private clearUnitSelection(): void {
        this.selectedUnits = []
        for (const marker of this.selectionMarkers.values()) marker.destroy()
        this.selectionMarkers.clear()
    }

    private moveSelectedUnits(x: number, y: number): void {
        const spacing = this.selectedUnits.length > 1 ? 38 : 0
        this.selectedUnits.forEach((unit, index) => {
            const angle = (index / Math.max(1, this.selectedUnits.length)) * Math.PI * 2
            const halfWidth = unit.getWidth() / 2
            const halfHeight = unit.getHeight() / 2
            const targetX = Math.max(halfWidth, Math.min(BATTLEFIELD_WIDTH - halfWidth, x + Math.cos(angle) * spacing))
            const targetY = Math.max(halfHeight, Math.min(BATTLEFIELD_HEIGHT - halfHeight, y + Math.sin(angle) * spacing))
            if (unit.active) unit.moveTo(targetX, targetY)
        })
    }

    private handlePointerDown(pointer: Phaser.Input.Pointer): void {
        if (pointer.button === 2) {
            this.setTargetCommand()
            if (this.selectedUnits.length > 0) this.moveSelectedUnits(pointer.worldX, pointer.worldY)
            return
        }
        if (pointer.button !== 0) return
        if (this.targetCommand) {
            this.applyTargetCommand(pointer)
            return
        }
        this.dragStart = { x: pointer.worldX, y: pointer.worldY }
        this.selectionBox?.clear().setVisible(false)
    }

    private handlePointerMove(pointer: Phaser.Input.Pointer): void {
        if (!this.dragStart || !pointer.leftButtonDown()) return
        const dx = pointer.worldX - this.dragStart.x
        const dy = pointer.worldY - this.dragStart.y
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
        const x = Math.min(this.dragStart.x, pointer.worldX)
        const y = Math.min(this.dragStart.y, pointer.worldY)
        const width = Math.abs(dx)
        const height = Math.abs(dy)
        this.selectionBox?.clear().lineStyle(2, 0x8bd8ff, 1).fillStyle(0x8bd8ff, 0.18).fillRect(x, y, width, height).strokeRect(x, y, width, height).setVisible(true)
    }

    private handlePointerUp(pointer: Phaser.Input.Pointer): void {
        if (!this.dragStart || pointer.button !== 0) return
        const start = this.dragStart
        this.cancelDrag()
        const dx = pointer.worldX - start.x
        const dy = pointer.worldY - start.y
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
            if (start.entity?.active) this.selectEntity(start.entity)
            else this.clearSelection()
            return
        }

        const x1 = Math.min(start.x, pointer.worldX)
        const x2 = Math.max(start.x, pointer.worldX)
        const y1 = Math.min(start.y, pointer.worldY)
        const y2 = Math.max(start.y, pointer.worldY)
        const units = this.entities.getChildren().filter((entity): entity is Unit =>
            entity instanceof Unit && !(entity instanceof CavebornUnit) && entity.active &&
            entity.x >= x1 && entity.x <= x2 && entity.y >= y1 && entity.y <= y2
        )
        this.selectUnits(units)
    }

    private cancelDrag(): void {
        this.dragStart = undefined
        this.selectionBox?.clear().setVisible(false)
    }

    private setTargetCommand(command?: TargetCommand): void {
        const hasMonk = this.selectedUnits.some(unit => unit instanceof Monk)
        const hasCombatUnit = this.selectedUnits.some(unit => !(unit instanceof Monk))
        if (command && (!this.selectedUnits.length ||
            (command === 'heal' && !hasMonk) ||
            (command === 'attack' && !hasCombatUnit))) return
        this.cancelDrag()
        this.targetCommand = command === this.targetCommand ? undefined : command
        this.commandDeck.setCommand(this.targetCommand, this.selectedUnits.length > 0, Boolean(this.selectedEntity))
        this.game.canvas.style.cursor = this.targetCommand ? 'crosshair' : ''
    }

    private applyTargetCommand(pointer: Phaser.Input.Pointer, entity?: Entity): void {
        if (this.targetCommand === 'move') {
            this.moveSelectedUnits(pointer.worldX, pointer.worldY)
        } else if (this.targetCommand === 'attack' && entity?.active &&
            !(entity instanceof Resource) && !this.selectedUnits.some(unit => unit === entity)) {
            this.selectedUnits.filter(unit => !(unit instanceof Monk)).forEach(unit => unit.useAbility(entity))
        } else if (this.targetCommand === 'heal' && entity instanceof Unit && entity.active &&
            !(entity instanceof CavebornUnit)) {
            this.selectedUnits.filter(unit => unit instanceof Monk && unit !== entity).forEach(unit => unit.useAbility(entity))
        } else {
            return
        }
        this.setTargetCommand()
    }

    private handleCommandKey(event: KeyboardEvent): void {
        if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
        switch (event.code) {
            case 'KeyM': this.setTargetCommand('move'); break
            case 'KeyA': this.setTargetCommand('attack'); break
            case 'KeyH': this.setTargetCommand('heal'); break
            case 'Escape':
                if (this.targetCommand) this.setTargetCommand()
                else this.clearSelection()
                break
        }
    }

    private resizeCamera(): void {
        const camera = this.cameras.main
        camera.setZoom(Math.max(1, camera.width / BATTLEFIELD_WIDTH * 1.12, camera.height / BATTLEFIELD_HEIGHT * 1.12))
    }

    private produceUnit(building: Building, unitType: ProductionUnitType): boolean {
        const unit = getProductionUnits(building.getBuildingType()).find(({ type }) => type === unitType)
        const queueSize = this.productionQueue.filter((job) => job.building === building).length
        if (!unit || !building.active || queueSize >= PRODUCTION_QUEUE_LIMIT || !this.resourceStore.spend(unit.cost)) return false

        this.productionQueue.push({ building, unit, elapsed: 0 })
        return true
    }

    private getQueue(building: Building): ProductionQueueItem[] {
        return this.productionQueue
            .filter((job) => job.building === building)
            .map(({ unit, elapsed }) => ({
                unit,
                progress: Math.min(1, elapsed / unit.duration)
            }))
    }

    private getPopulation(): number {
        return this.entities.getChildren().filter(entity => entity instanceof Unit && !(entity instanceof CavebornUnit) && entity.active).length
    }

    private getPopulationLimit(): number {
        const houses = this.entities.getChildren().filter(entity =>
            entity instanceof Building && entity.active && entity.getBuildingType()?.startsWith('HOUSE')
        ).length
        return 10 + houses * 5
    }

    private tickProduction = () => {
        const completed: ProductionJob[] = []
        for (const job of this.productionQueue) {
            job.elapsed += 0.25
            if (job.elapsed >= job.unit.duration) completed.push(job)
        }

        for (const job of completed) {
            const index = this.productionQueue.indexOf(job)
            if (index >= 0) this.productionQueue.splice(index, 1)
            if (job.building.active) this.spawnProducedUnit(job)
        }

        this.gameHud?.refresh()
        if (this.selectedEntity instanceof Building) this.buildingPanel?.refresh()
    }

    private spawnProducedUnit(job: ProductionJob): void {
        const color = job.building.getColor()
        if (!color) return
        const spawnX = job.building.x + job.building.getWidth() / 2 + 90
        const spawnY = job.building.y + 80
        switch (job.unit.type) {
            case 'WARRIOR':
                new Warrior(this, spawnX, spawnY, color)
                break
            case 'LANCER':
                new Lancer(this, spawnX, spawnY, color)
                break
            case 'ARCHER':
                new Archer(this, spawnX, spawnY, color)
                break
            case 'MONK':
                new Monk(this, spawnX, spawnY, color)
                break
        }
    }

    private handleProjectileHit: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (
        object1,
        object2
    ) => {
        const arrow = object1 as ArcherArrow
        const target = object2 as Entity
        if(target == arrow.shooter) return
        target.takeDamage(arrow.shooter)
        arrow.destroy()
    }
}
