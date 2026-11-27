import { Scene, Math as PhaserMath } from 'phaser';
import { UnitLoader } from '../loaders/unit';
import { TerrainLoader } from '../loaders/terrain';
import { BuildingLoader } from '../loaders/building';
import { ProjectileLoader } from '../loaders/projectile';
import { EffectLoader } from '../loaders/effect';
import { UILoader } from '../loaders/ui';
import { ResourceLoader } from '../loaders/resource';
import { Archer } from '../entities/units/soldiers/Archer';
import { Monk } from '../entities/units/soldiers/Monk';
import { Lancer } from '../entities/units/soldiers/Lancer';
import { Pawn } from '../entities/units/soldiers/Pawn';
import { Archery } from '../entities/buildings/Archery';
import { Monastery } from '../entities/buildings/Monastery';
import { Barracks } from '../entities/buildings/Barracks';
import { House1 } from '../entities/buildings/House1';
import { Tower } from '../entities/buildings/Tower';
import { Castle } from '../entities/buildings/Castle';
import { Tree } from '../entities/resources/Tree';
import { Sheep } from '../entities/resources/Sheep';
import { Cave } from '../entities/buildings/Cave';
import { Gold } from '../entities/resources/Gold';
import { Warrior } from '../entities/units/soldiers/Warrior';
import { GamePhysics } from './GamePhysics';
import { GameState } from './GameState';
import { GameController } from './GameController';
import { MouseCameraPan } from './MouseCameraPan';
import { Skull } from '../entities/units/elves/Skull';
import { Thief } from '../entities/units/elves/Thief';
import { Minotaur } from '../entities/units/elves/Minotaur';
import { Gnoll } from '../entities/units/elves/Gnoll';
import { Gnome } from '../entities/units/elves/Gnome';
import { BombFish } from '../entities/units/fishes/BombFish';
import { HarpoonShark } from '../entities/units/fishes/HarpoonShark';
import { Bear } from '../entities/units/animals/Bear';
import { Lizard } from '../entities/units/animals/Lizard';
import { Snake } from '../entities/units/animals/Snake';
import { Spider } from '../entities/units/animals/Spider';
import { Turtle } from '../entities/units/animals/Turtle';
import { Panda } from '../entities/units/animals/Panda';
import { SpearGoblin } from '../entities/units/elves/SpearGoblin';
import { TorchGoblin } from '../entities/units/elves/TorchGoblin';
import { GoblinHut } from '../entities/buildings/GoblinHut';
import { WoodenFence } from '../entities/buildings/WoodenFence';
import { FishHut } from '../entities/buildings/FishHut';
import { PirateTower } from '../entities/buildings/PirateTower';
import { PaddleShark } from '../entities/units/fishes/PaddleShark';
import { MapLoader } from '../loaders/map';
import { ArmyTester } from '../debug/ArmyTester';
import { GameMap, MovementLayer } from '../terrains/GameMap';
import { BUILDING_SCALE, BUILDING_SIZE } from '../configs/spritesheets/buildings';
import { GOLD_STONE_SIZE } from '../configs/spritesheets/resources/gold_stone';
import { BuildingType } from '../types/buildings';
import { getSelectedMap } from '../configs/maps';
import { CAMERA_ZOOM } from '../configs/game';
import { Building } from '../entities/buildings/Building';
import { createMatch, MATCH_FACTIONS } from './MatchSetup';
import { getProductionUnits, ProductionUnitConfig, ProductionUnitType } from '../configs/production';
import { BuildingPanel, PRODUCTION_QUEUE_LIMIT } from '../ui/BuildingPanel';
import { GameHUD } from '../ui/GameHUD';
import { CommandDeck } from '../ui/CommandDeck';
import { Minimap } from '../ui/Minimap';

/** Middle of the demo layout below (it was drawn around this point). */
const DEMO_CENTRE = { x: 875, y: 575 }
/** Colour of the sea tiles, shown around the map when the whole map is in view. */
const SEA_COLOUR = '#47aba9'

interface ProductionJob {
    building: Building
    unit: ProductionUnitConfig
    elapsed: number
}

export class GameScene extends Scene {
    gamePhysics: GamePhysics
    gameState: GameState
    private gameController?: GameController
    private mousePan?: MouseCameraPan
    private productionQueue: ProductionJob[] = []
    /** Terrain, walkable cells and path searches of the loaded map. */
    map: GameMap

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
        this.loadSpritesheets()
        MapLoader.load(this, getSelectedMap())
    }

    create() {
        const tester = ArmyTester.isEnabled()
        this.map = MapLoader.create(this, getSelectedMap(), tester)
        this.physics.world.setBounds(0, 0, this.map.widthInPixels, this.map.heightInPixels)
        this.cameras.main.setBounds(0, 0, this.map.widthInPixels, this.map.heightInPixels)

        const requestedFaction = new URLSearchParams(window.location.search).get('player')
        this.gameState = new GameState(this, !tester && requestedFaction === '2' ? 2 : 1)
        this.gamePhysics = new GamePhysics(this, 2)
        this.createAnimations()
        const pawn = tester ? this.createTesterLayout() : createMatch(this)

        this.cameras.main.startFollow(pawn, true)
        this.cameras.main.setBackgroundColor(SEA_COLOUR)
        this.setZoom(tester ? CAMERA_ZOOM.DEFAULT : 1)
        this.setupZoomControls(tester)
        const mousePan = new MouseCameraPan(this.game.canvas, this.cameras.main)
        this.mousePan = mousePan
        this.events.once('shutdown', () => {
            mousePan.destroy()
            this.mousePan = undefined
        })
        if (tester) new ArmyTester(this)
        else this.createHUD()
    }

    private createTesterLayout(): Pawn {
        // Demo entities. Their layout was drawn for an empty 5000x5000 field: it is moved next to the base
        // of player 1, and every entity takes the free spot (flat ground or water) closest to its place.
        const spawn = this.map.getSpawn(1)
        const shiftX = (spawn?.worldX ?? DEMO_CENTRE.x) - DEMO_CENTRE.x
        const shiftY = (spawn?.worldY ?? DEMO_CENTRE.y) - DEMO_CENTRE.y
        const taken = new Set<number>()
        const at = (x: number, y: number, widthCells: number, heightCells: number, layer: MovementLayer = "land") => {
            const found = this.map.findFreeSpot(x + shiftX, y + shiftY, widthCells, heightCells, layer, taken)
            if (!found) return { x: x + shiftX, y: y + shiftY }
            for (const cell of found.cells) taken.add(cell)
            return found
        }
        const cells = (pixels: number) => Math.ceil(pixels / this.map.cellSize)

        // buildings first (they need the most room), with their sprite size in cells
        const building = (type: BuildingType, x: number, y: number) => {
            const size = BUILDING_SIZE[type]
            return at(x, y, cells(size.width * BUILDING_SCALE), cells(size.height * BUILDING_SCALE))
        }
        let p = building("CASTLE", 900, 700)
        new Castle(this, p.x, p.y, 1, "PURPLE")
        p = building("MONASTERY", 500, 650)
        new Monastery(this, p.x, p.y, 1, "YELLOW")
        p = building("ARCHERY", 380, 570)
        new Archery(this, p.x, p.y, 2, 'BLUE')
        p = building("BARRACKS", 300, 300)
        new Barracks(this, p.x, p.y, 2, "PURPLE")
        p = building("TOWER", 900, 500)
        new Tower(this, p.x, p.y, 2, "BLUE")
        p = building("HOUSE1", 900, 300)
        new House1(this, p.x, p.y, 1, "RED")
        p = at(1350, 300, 4, 3)
        new Cave(this, p.x, p.y, 2)
        p = at(1450, 550, 4, 4)
        new GoblinHut(this, p.x, p.y, 2)
        p = at(1380, 550, 1, 1)
        new WoodenFence(this, p.x, p.y, 2)
        p = at(1450, 750, 3, 3)
        new FishHut(this, p.x, p.y, 1)
        p = at(1550, 750, 3, 4)
        new PirateTower(this, p.x, p.y, 1)

        // resources
        p = at(1000, 300, 2, 3)
        new Tree(this, p.x, p.y, 0)
        p = at(1100, 300, 1, 1)
        new Sheep(this, p.x, p.y)
        for(let i = 0; i < 6; i++){
            const gold = GOLD_STONE_SIZE[i]
            p = at(800 + 100*i, 400, cells(gold.size.width * gold.scale), cells(gold.size.height * gold.scale))
            new Gold(this, p.x, p.y, i)
        }

        // units (a unit is about 2 cells wide)
        const unit = (x: number, y: number, layer: MovementLayer = "land") => at(x, y, 2, 2, layer)
        p = unit(700, 500)
        new Warrior(this, p.x, p.y, 2, "BLACK")
        p = unit(600, 500)
        new Warrior(this, p.x, p.y, 1, "RED")
        p = unit(300, 200)
        new Archer(this, p.x, p.y, 2, "BLACK")
        p = unit(200, 200)
        new Monk(this, p.x, p.y, 1, "BLACK")
        p = unit(200, 250)
        new Lancer(this, p.x, p.y, 2, "BLUE")
        p = unit(600, 600)
        const pawn = new Pawn(this, p.x, p.y, 1, "RED")
        p = unit(350, 450)
        new Skull(this, p.x, p.y, 2)
        p = unit(680, 730)
        new Panda(this, p.x, p.y, 1)
        p = unit(850, 400)
        new Thief(this, p.x, p.y, 2)
        p = unit(550, 200)
        new Minotaur(this, p.x, p.y, 1)
        p = unit(750, 950)
        new Gnoll(this, p.x, p.y, 2)
        p = unit(400, 790)
        new Gnome(this, p.x, p.y, 1)
        p = unit(1050, 550)
        new SpearGoblin(this, p.x, p.y, 2)
        p = unit(1120, 550)
        new SpearGoblin(this, p.x, p.y, 2, "PIG_RIDER")
        p = unit(1200, 550)
        new TorchGoblin(this, p.x, p.y, 2)
        p = unit(1100, 600)
        new Bear(this, p.x, p.y, 1)
        p = unit(1000, 700)
        new Lizard(this, p.x, p.y, 2)
        p = unit(1200, 700)
        new Snake(this, p.x, p.y, 1)
        p = unit(1300, 700)
        new Spider(this, p.x, p.y, 2)
        p = unit(1150, 800)
        new Turtle(this, p.x, p.y, 1)
        p = unit(950, 200, "water")
        new BombFish(this, p.x, p.y, 2)
        p = unit(200, 650, "water")
        new HarpoonShark(this, p.x, p.y, 1)
        p = unit(1300, 650, "water")
        new PaddleShark(this, p.x, p.y, 1)

        return pawn
    }

    update(): void {
        this.mousePan?.update()
        this.gameController?.update()
    }

    private createHUD(): void {
        const factionId = this.gameState.factionId
        const faction = this.gamePhysics.getFaction(factionId)
        this.productionQueue = []
        const identity = MATCH_FACTIONS[factionId - 1]

        const overlay = document.createElement('div')
        overlay.className = 'battlefield-hud'
        this.game.canvas.parentElement!.append(overlay)
        const hud = new GameHUD(
            overlay,
            faction.stockpile,
            identity.name,
            () => faction.units.getChildren().filter(unit => unit.active).length,
            () => 10 + 5 * (faction.buildings.getChildren() as Building[])
                .filter(building => building.active && building.getBuildingType()?.startsWith('HOUSE')).length
        )
        const dock = document.createElement('div')
        dock.className = 'battlefield-bottom'
        overlay.append(dock)
        const deck = new CommandDeck(this, dock, command => this.gameController?.setCommand(command), () => this.gameController?.clearSelection())
        const production = new BuildingPanel(
            this, deck.actions, faction.stockpile, factionId,
            (building, unit) => this.queueUnit(building, unit),
            building => this.productionQueue.filter(job => job.building === building)
                .map(job => ({ unit: job.unit, progress: Math.min(1, job.elapsed / job.unit.duration) }))
        )
        const minimap = new Minimap(dock, this.map, this.cameras.main)
        this.gameController = new GameController(this, deck, production, minimap)
        this.time.addEvent({
            delay: 250,
            loop: true,
            callback: () => {
                this.tickProduction()
                hud.refresh()
                production.refresh()
            }
        })
        this.events.once('shutdown', () => {
            this.gameController = undefined
            production.destroy()
            hud.destroy()
            overlay.remove()
        })
    }

    private queueUnit(building: Building, type: ProductionUnitType): boolean {
        const unit = getProductionUnits(building.getBuildingType()).find(candidate => candidate.type === type)
        if (!building.active || building.factionId !== this.gameState.factionId || !unit) return false
        const count = this.productionQueue.filter(job => job.building === building).length
        const { stockpile } = this.gamePhysics.getFaction(building.factionId)
        if (count >= PRODUCTION_QUEUE_LIMIT || !stockpile.spend(unit.cost)) return false
        this.productionQueue.push({ building, unit, elapsed: 0 })
        return true
    }

    private tickProduction(): void {
        if (!this.productionQueue.length) return
        const occupied = new Set<number>()
        for (const unit of this.gamePhysics.getAllUnits()) {
            if (!unit.active) continue
            const cell = this.map.worldToCell(unit.x, unit.y)
            occupied.add(cell.y * this.map.width + cell.x)
        }
        this.productionQueue = this.productionQueue.filter(job => {
            if (!job.building.active) return false
            job.elapsed = Math.min(job.unit.duration, job.elapsed + 0.25)
            return job.elapsed < job.unit.duration || !this.spawnTrainedUnit(job, occupied)
        })
    }

    private spawnTrainedUnit({ building, unit }: ProductionJob, occupied: Set<number>): boolean {
        const color = building.getColor() ?? 'BLUE'
        const x = building.x
        const y = building.getFootprint()?.bottom ?? building.y + building.getHeight() / 2
        const spot = this.map.findFreeSpot(x, y + this.map.cellSize, 2, 2, 'land', occupied, 12)
        if (!spot) return false
        spot.cells.forEach(cell => occupied.add(cell))
        const faction = building.factionId
        switch (unit.type) {
            case 'WARRIOR': new Warrior(this, spot.x, spot.y, faction, color); break
            case 'LANCER': new Lancer(this, spot.x, spot.y, faction, color); break
            case 'ARCHER': new Archer(this, spot.x, spot.y, faction, color); break
            case 'MONK': new Monk(this, spot.x, spot.y, faction, color); break
        }
        return true
    }

    /** Zoom that shows the whole map: it fits the screen in both directions (with empty bars on the sides). */
    private getOverviewZoom(): number {
        const camera = this.cameras.main
        return Math.min(camera.width / this.map.widthInPixels, camera.height / this.map.heightInPixels)
    }

    private setZoom(zoom: number): void {
        const camera = this.cameras.main
        camera.setZoom(PhaserMath.Clamp(zoom, this.getOverviewZoom(), CAMERA_ZOOM.MAX))
        // When the view is wider (or taller) than the map, widen the bounds evenly on both sides so the map
        // stays centred instead of sticking to the left (or top) edge; the bars show the sea colour.
        const padX = Math.max(0, (camera.width / camera.zoom - this.map.widthInPixels) / 2)
        const padY = Math.max(0, (camera.height / camera.zoom - this.map.heightInPixels) / 2)
        camera.setBounds(-padX, -padY, this.map.widthInPixels + 2 * padX, this.map.heightInPixels + 2 * padY)
    }

    /** Mouse wheel and +/- zoom in and out. V toggles the map overview. */
    private setupZoomControls(tester: boolean): void {
        const camera = this.cameras.main
        let zoomBeforeOverview = CAMERA_ZOOM.DEFAULT
        this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _objects: unknown, _dx: number, dy: number) => {
            if (dy !== 0) this.setZoom(dy > 0 ? camera.zoom / CAMERA_ZOOM.STEP : camera.zoom * CAMERA_ZOOM.STEP)
        })
        const onKey = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
            if (event.key === '-' || event.key === '_') this.setZoom(camera.zoom / CAMERA_ZOOM.STEP)
            else if (event.key === '+' || event.key === '=') this.setZoom(camera.zoom * CAMERA_ZOOM.STEP)
            else if (event.code === 'KeyV' || (tester && event.code === 'KeyM')) {
                const overview = this.getOverviewZoom()
                if (camera.zoom > overview * 1.01) {
                    zoomBeforeOverview = camera.zoom
                    this.setZoom(overview)
                } else {
                    this.setZoom(zoomBeforeOverview)
                }
            }
        }
        const onResize = () => this.setZoom(camera.zoom)
        this.input.keyboard?.on('keydown', onKey)
        this.scale.on('resize', onResize)
        this.events.once('shutdown', () => {
            this.input.keyboard?.off('keydown', onKey)
            this.scale.off('resize', onResize)
        })
    }

    private loadSpritesheets(){
        UnitLoader.loadSpritesheets(this)
        BuildingLoader.loadSpritesheets(this)
        ProjectileLoader.loadSpritesheets(this)
        EffectLoader.loadSpritesheets(this)
        UILoader.loadSpritesheets(this)
        ResourceLoader.loadSpritesheets(this)
        TerrainLoader.loadSpritesheets(this)
    }
    private createAnimations(){
        TerrainLoader.createAnimation(this)
        UnitLoader.createAnimations(this)
        BuildingLoader.createAnimations(this)
        EffectLoader.createAnimations(this)
        ProjectileLoader.createAnimations(this)
        ResourceLoader.createAnimations(this)
    }
}
