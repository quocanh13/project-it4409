import { Scene } from 'phaser';
import { UnitLoader } from '../loaders/unit';
import { TerrainLoader } from '../loaders/terrain';
import { BuildingLoader } from '../loaders/building';
import { ProjectileLoader } from '../loaders/projectile';
import { EffectLoader } from '../loaders/effect';
import { UILoader } from '../loaders/ui';
import { ResourceLoader } from '../loaders/resource';
import { NavMap } from '../pathfinding/NavMap';
import { MapLoader } from '../loaders/map';
import { getSelectedMap, MAP_TEAMS, NO_MAP } from '../configs/maps';
import { MapLogicData } from '../types/maps';
import { createMapMenu } from '../ui/map_controls';
import { Minimap } from '../ui/Minimap';
import { FogOfWar } from '../fog/FogOfWar';
import { CameraController } from '../camera/CameraController';
import { WorldPoint } from '../pathfinding/NavMap';
import { Building } from '../entities/buildings/Building';
import { CombatEntity } from '../entities/CombatEntity';
import { CAMERA_ZOOM, SCALE } from '../configs/game';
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
import { Skull } from '../entities/units/elves/Skull';
import { Thief } from '../entities/units/elves/Thief';
import { Minotaur } from '../entities/units/elves/Minotaur';
import { Gnoll } from '../entities/units/elves/Gnoll';
import { Gnome } from '../entities/units/elves/Gnome';
import { BombFish } from '../entities/units/fishes/BombFish';
import { Harpoon } from '../entities/projectiles/Harpoon';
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
import { Bat } from '../entities/units/enemies/Bat';
import { Bee } from '../entities/units/enemies/Bee';
import { Imp } from '../entities/units/enemies/Imp';
import { FLYING_ALTITUDE_LEVEL } from '../configs/game';

/** Side (px) of the test field without a map. */
const FIELD_SIZE = 5000
/** Part of the test field its minimap shows. */
const TEST_FIELD_VIEW = { width: 2000, height: 1300 }
/** A world wider than this (px) is too big to show at once: see CameraControllerOptions.limit. */
const LARGE_WORLD = 8000
const LARGE_WORLD_MIN_ZOOM = 0.35
/** Water units, by the names used in the map files. */
const FISH = { harpoon: HarpoonShark, paddle: PaddleShark, bomb: BombFish }

export class GameScene extends Scene {
    private cameraController: CameraController
    private minimap: Minimap
    /** What each player has seen of the map, and which player is at the mouse. */
    fog: FogOfWar
    /** Where units can walk, and the paths around the buildings. */
    navigation: NavMap
    gamePhysics: GamePhysics
    gameState: GameState
    gameController: GameController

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
        const config = getSelectedMap()
        if(config) MapLoader.load(this, config)
    }

    create() {
        const config = getSelectedMap()
        const logic: MapLogicData | undefined = config ? this.cache.json.get(config.logicKey) : undefined
        // Before any building is created: each one adds itself to this grid.
        this.navigation = logic ? new NavMap(logic, logic.tile * SCALE) : NavMap.flat(FIELD_SIZE, FIELD_SIZE)
        if(config) MapLoader.create(this, config, this.navigation)

        const { widthInPixels, heightInPixels } = this.navigation
        this.physics.world.setBounds(0, 0, widthInPixels, heightInPixels)
        this.cameras.main.setBounds(0, 0, widthInPixels, heightInPixels)

        this.gamePhysics = new GamePhysics(this, 2)
        this.gameController = new GameController(this)
        this.createAnimations()

        if(logic) this.createMapEntities(logic)
        else this.createTestField()
    }

    update(time: number, delta: number) {
        this.cameraController.update(delta)
        this.fog.update(time)
        this.gameController.update()
        this.minimap.update(time)
    }

    /** Camera controls, the minimap and the menu. The view starts on `start`, F1, F2, ... show `bases`, and
     * until a unit is selected the camera locks on `home`. */
    private setupCamera(logic: MapLogicData | undefined, start: WorldPoint, bases: WorldPoint[], home: () => WorldPoint) {
        const { widthInPixels, heightInPixels } = this.navigation
        let showLock: (locked: boolean) => void = () => {}
        this.cameraController = new CameraController(this, {
            width: widthInPixels,
            height: heightInPixels,
            getFocus: () => this.gameController.getFocus() ?? home(),
            bases,
            limit: widthInPixels > LARGE_WORLD
                ? { minZoom: LARGE_WORLD_MIN_ZOOM, showOverview: () => this.minimap.toggle() }
                : undefined,
            onLockChange: locked => showLock(locked)
        })
        // On the test field players 1 and 2 fight each other.
        this.fog = new FogOfWar(this, this.gamePhysics, widthInPixels, heightInPixels, this.navigation.cellSize,
            logic ? MAP_TEAMS : [[1], [2]])
        // Beyond the map is as unknown as the black fog.
        this.cameras.main.setBackgroundColor('#000000')
        this.cameraController.setZoom(logic ? CAMERA_ZOOM.DEFAULT : 0.8)
        this.cameras.main.centerOn(start.x, start.y)

        // The test field is much bigger than what stands on it: its minimap shows the corner in use.
        const size = logic ? { width: widthInPixels, height: heightInPixels } : TEST_FIELD_VIEW
        this.minimap = new Minimap(this, this.cameraController, size.width, size.height, logic, () =>
            this.gamePhysics.factions.filter(Boolean).flatMap(faction => [
                ...faction.buildings.getChildren(), ...faction.units.getChildren()
            ]).filter(object => object.active && this.fog.canSee(object as CombatEntity)).map(object => {
                const entity = object as CombatEntity
                return { x: entity.x, y: entity.y, factionId: entity.factionId, isBuilding: entity instanceof Building }
            }), this.fog, point => this.gameController.orderAt(point))
        showLock = createMapMenu(getSelectedMap()?.key ?? NO_MAP, this.cameraController, this.fog).showLock
    }

    /** A castle, villagers and a few soldiers at every base of the map, plus its bears and fish. */
    private createMapEntities(logic: MapLogicData) {
        const colours = ["BLUE", "RED", "YELLOW", "PURPLE"] as const
        const size = this.navigation.cellSize
        const taken = new Set<number>()
        const spawns = [...logic.spawns].sort((a, b) => a.player - b.player)
        const castles = spawns.map(spawn => {
            const point = this.navigation.cellToWorld(spawn.x, spawn.y)
            return new Castle(this, point.x, point.y, 0, spawn.player, colours[spawn.player - 1])
        })
        this.gameState = new GameState(this, 1, castles[0])

        for(const spawn of spawns){
            const base = this.navigation.cellToWorld(spawn.x, spawn.y)
            const colour = colours[spawn.player - 1]
            // A unit takes the free ground closest to its place below the castle.
            const place = (dx: number, dy: number, create: (x: number, y: number) => void) => {
                const found = this.navigation.findFreeSpot(base.x + dx * size, base.y + dy * size, 2, taken)
                if(!found) return
                for(const cell of found.cells) taken.add(cell)
                create(found.x, found.y)
            }
            for(const dx of [-3, 0, 3]) place(dx, 6, (x, y) => new Pawn(this, x, y, 0, spawn.player, colour))
            for(const dx of [-2, 2]) place(dx, 9, (x, y) => new Warrior(this, x, y, 0, spawn.player, colour))
            place(0, 9, (x, y) => new Archer(this, x, y, 0, spawn.player, colour))
        }
        // Bears belong to nobody (faction 0).
        for(const [x, y] of logic.bears){
            const point = this.navigation.cellToWorld(x, y)
            new Bear(this, point.x, point.y, 0, 0)
        }
        for(const [x, y, player, kind] of logic.fish ?? []){
            const point = this.navigation.cellToWorld(x, y)
            new FISH[kind](this, point.x, point.y, 0, player)
        }

        // Start on the base of player 1, a little below the castle.
        const bases = castles.map(castle => ({ x: castle.x, y: castle.y }))
        this.setupCamera(logic, { x: bases[0].x, y: bases[0].y + 3 * size }, bases, () => bases[0])
    }

    /** The old field without a map (?map=none), with one of nearly everything. */
    private createTestField() {
        const castle = new Castle(this, 900, 700, 0, 1, "PURPLE")
        this.gameState = new GameState(this, 1, castle)

        const warrior = new Warrior(this, 700, 500, 0, 2, "BLACK")
        const warrior1 = new Warrior(this, 600, 500, 0, 1, "RED")
        const archer1 = new Archer(this, 1000, 500, 0, 2, "BLACK")
        const archer2 = new Archer(this, 300, 200, 0, 2, "RED")
        const archer3 = new Archer(this, 300, 200, 0, 2, "BLUE")
        const monk = new Monk(this, 200, 200, 0, 1, "BLACK")
        const lancer = new Lancer(this, 200, 250, 0, 2, "BLUE")
        const pawn = new Pawn(this, 600, 600, 0, 1, "RED")
        const pawn1 = new Pawn(this, 700, 600, 0, 1, "BLUE")
        new Skull(this, 350, 450, 0, 2)
        new Panda(this, 680, 730, 0, 1)
        new Thief(this, 850, 400, 0, 2)
        new Minotaur(this, 550, 200, 0, 1)
        new Gnoll(this, 750, 950, 0, 2)
        new Gnome(this, 400, 790, 0, 1)

        new PaddleShark(this, 1300, 650, 0, 1)
        new SpearGoblin(this, 1050, 550, 0, 2)
        new SpearGoblin(this, 1120, 550, 0, 2, "PIG_RIDER")
        new TorchGoblin(this, 1200, 550, 0, 2)
        new Cave(this, 1350, 300, 0, 2)
        new Bear(this, 1100, 600, 0, 1)
        new Lizard(this, 1000, 700, 0, 2)
        new Snake(this, 1200, 700, 0, 1)
        new Spider(this, 1300, 700, 0, 2)
        new Turtle(this, 1150, 800, 0, 1)
        // new Bat(this, 1150, 500, 1, 2)
        // new Bee(this, 1200, 500, 1, 1)
        // new Imp(this, 1250, 500, 1, 2)
        new GoblinHut(this, 1450, 550, 0, 2)
        new WoodenFence(this, 1380, 550, 0, 2)
        new FishHut(this, 1450, 750, 0, 1)
        new PirateTower(this, 1550, 750, 0, 1)

        const archery = new Archery(this, 380, 570, 0, 2, 'BLUE')
        const monarch = new Monastery(this, 500, 650, 0, 1, "YELLOW")
        const barrack = new Barracks(this, 300, 300, 0, 2, "PURPLE")
        const house1 = new House1(this, 900, 300, 0, 1, "RED")
        const tower = new Tower(this, 900, 500, 0, 2, "BLUE")
        
        barrack.spawnUnit("WARRIOR")
        archery.spawnUnit("ARCHER")
        for(let i = 0; i < 10; i++){
            (new BombFish(this, 800, 700, 0, 2)).changeToOnRangedBuildingState(castle);
            (new HarpoonShark(this, 950, 700, 0, 1)).changeToOnRangedBuildingState(castle)
        }

        const tree = new Tree(this, 1000, 300, 0, 0)
        const sheep = new Sheep(this, 1100, 300, 0)
        for(let i = 0; i < 6; i++){
            new Gold(this, 800 + 100*i, 400, 0, i)
        }

        this.setupCamera(undefined, pawn, [{ x: castle.x, y: castle.y }], () => pawn.active ? pawn : castle)
        const camera = this.cameras.main
        console.log({
            zoom: camera.zoom,
            width: camera.width,
            height: camera.height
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
