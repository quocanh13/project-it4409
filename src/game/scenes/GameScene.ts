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
import { Tilemap } from '../terrains/Tilemap';
import { Building } from '../entities/buildings/Building';
import { BuildingPanel, ProductionQueueItem } from '../ui/BuildingPanel';
import { GameHUD } from '../ui/GameHUD';
import { ResourceStore } from '../economy/ResourceStore';
import { getProductionUnits, ProductionUnitConfig, ProductionUnitType } from '../configs/production';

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
    private productionQueue: ProductionJob[] = []
    private selectedUnits: Unit[] = []
    private selectionMarkers = new Map<Unit, Phaser.GameObjects.Graphics>()
    private selectionBox?: Phaser.GameObjects.Graphics
    private dragStart?: { x: number, y: number }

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
        const textureKeys = this.textures.getTextureKeys()
        console.log(textureKeys)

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

        this.resourceStore = new ResourceStore({ wood: 200, gold: 120, meat: 100 })
        this.gameHud = new GameHUD(
            this,
            this.resourceStore,
            () => this.getPopulation(),
            () => this.getPopulationLimit()
        )
        this.buildingPanel = new BuildingPanel(
            this,
            this.resourceStore,
            (building, unitType) => this.produceUnit(building, unitType),
            (building) => this.getQueue(building),
            () => this.clearSelection()
        )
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

        const archer = new Archer(this, 300, 200, "BLACK")
        const warrior = new Warrior(this, 700, 500, "BLACK")
        const warrior1 = new Warrior(this, 600, 500, "RED")
        const monk = new Monk(this, 200, 200, "BLACK")
        const lancer = new Lancer(this, 100, 100, "BLUE")
        const pawn = new Pawn(this, 600, 600, "RED")
        const archery = new Archery(this, 380, 570, 'BLUE')
        const monarch = new Monastery(this, 500, 650, "YELLOW")
        const barrack = new Barracks(this, 300, 300, "PURPLE")
        const house1 = new House1(this, 900, 300, "RED")
        const tower = new Tower(this, 900, 500, "BLUE")
        const castle = new Castle(this, 900, 700, "PURPLE")

        const tree = new Tree(this, 1000, 300, 0)
        const sheep = new Sheep(this, 1100, 300)

        new Cave(this, 1350, 150)
        new Bear(this, 1100, 600)
        new Lizard(this, 1000, 700)
        new Snake(this, 1200, 700)
        new Spider(this, 1300, 700)
        new Turtle(this, 1150, 800)
    }

    handleEntityClick(entity: Entity) {
        if (entity instanceof Unit) {
            this.selectUnits([entity])
            return
        }

        this.clearUnitSelection()
        if(this.selectedEntity === undefined){
            this.selectedEntity = entity
            if (entity instanceof Building) this.buildingPanel.setBuilding(entity)
            return
        }

        if(this.selectedEntity === entity){
            if(entity instanceof Monk) entity.cancelHeal()
            this.clearSelection()
            return
        }

        if (entity instanceof Building && this.selectedEntity instanceof Building) {
            this.selectedEntity = entity
            this.buildingPanel.setBuilding(entity)
            return
        }

        if(this.selectedEntity instanceof Unit)
            this.selectedEntity.useAbility(entity)
        this.clearSelection()
    }

    handleEntityRightClick(entity: Entity, pointer: Phaser.Input.Pointer) {
        if (this.selectedUnits.length === 0) return
        if (entity instanceof Unit) {
            this.moveSelectedUnits(pointer.worldX, pointer.worldY)
            return
        }
        this.selectedUnits.forEach((unit) => unit.active && unit.useAbility(entity))
    }

    update() {
        this.buildingPanel?.update()
        for (const [unit, marker] of this.selectionMarkers) {
            if (!unit.active) {
                marker.destroy()
                this.selectionMarkers.delete(unit)
                continue
            }
            marker.setPosition(unit.x, unit.y + unit.getHeight() * 0.34)
        }
    }

    private clearSelection() {
        this.selectedEntity = undefined
        this.buildingPanel?.clear()
        this.clearUnitSelection()
    }

    private selectUnits(units: Unit[]): void {
        this.selectedEntity = undefined
        this.buildingPanel?.clear()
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
    }

    private clearUnitSelection(): void {
        this.selectedUnits = []
        for (const marker of this.selectionMarkers.values()) marker.destroy()
        this.selectionMarkers.clear()
    }

    private moveSelectedUnits(x: number, y: number): void {
        const spacing = 38
        this.selectedUnits.forEach((unit, index) => {
            const angle = (index / Math.max(1, this.selectedUnits.length)) * Math.PI * 2
            unit.moveTo(x + Math.cos(angle) * spacing, y + Math.sin(angle) * spacing)
        })
    }

    private handlePointerDown(pointer: Phaser.Input.Pointer): void {
        if (pointer.button === 2) {
            if (this.selectedUnits.length > 0) this.moveSelectedUnits(pointer.worldX, pointer.worldY)
            return
        }
        if (pointer.button !== 0) return
        this.dragStart = { x: pointer.worldX, y: pointer.worldY }
        this.selectionBox?.clear().setVisible(false)
    }

    private handlePointerMove(pointer: Phaser.Input.Pointer): void {
        if (!this.dragStart || pointer.button !== 0) return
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
        this.dragStart = undefined
        const dx = pointer.worldX - start.x
        const dy = pointer.worldY - start.y
        this.selectionBox?.clear().setVisible(false)
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
            this.clearSelection()
            return
        }

        const x1 = Math.min(start.x, pointer.worldX)
        const x2 = Math.max(start.x, pointer.worldX)
        const y1 = Math.min(start.y, pointer.worldY)
        const y2 = Math.max(start.y, pointer.worldY)
        const units = this.entities.getChildren().filter((entity): entity is Unit => entity instanceof Unit && entity.active && entity.x >= x1 && entity.x <= x2 && entity.y >= y1 && entity.y <= y2)
        this.selectUnits(units)
    }

    private produceUnit(building: Building, unitType: ProductionUnitType): boolean {
        const unit = getProductionUnits(building.constructor.name).find(({ type }) => type === unitType)
        const queueSize = this.productionQueue.filter((job) => job.building === building).length
        if (!unit || !building.active || queueSize >= 3 || !this.resourceStore.spend(unit.cost)) return false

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
        return this.entities.getChildren().filter((entity) => entity instanceof Unit && entity.active).length
    }

    private getPopulationLimit(): number {
        const houses = this.entities.getChildren().filter((entity) => entity instanceof Building && entity.constructor.name.startsWith('House')).length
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
