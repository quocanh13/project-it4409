import { Scene } from 'phaser';
import { MapLoader } from '../loaders/map';
import { getSelectedMap, NO_MAP } from '../configs/maps';
import { MapLogicData } from '../types/maps';
import { createMapMenu } from '../ui/map_controls';
import { Minimap } from '../ui/Minimap';
import { CameraController } from '../camera/CameraController';
import { Building } from '../entities/buildings/Building';
import { CombatEntity } from '../entities/CombatEntity';
import { Resource } from '../entities/resources/Resource';
import { CAMERA_ZOOM, SCALE } from '../configs/game';
import { GameMap } from '../terrains/GameMap';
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
import { Pig } from '../entities/resources/Pig';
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
import { PigSpearGoblin } from '../entities/units/elves/PigSpearGoblin';
import { TorchGoblin } from '../entities/units/elves/TorchGoblin';
import { ProjectileHexShaman } from '../entities/units/elves/ProjectileHexShaman';
import { SpellHexShaman } from '../entities/units/elves/SpellHexShaman';
import { Troll } from '../entities/units/enemies/Troll';
import { GoblinHut } from '../entities/buildings/GoblinHut';
import { WoodenFence } from '../entities/buildings/WoodenFence';
import { FishHut } from '../entities/buildings/FishHut';
import { GroundPirateTower } from '../entities/buildings/GroundPirateTower';
import { WaterPirateTower } from '../entities/buildings/WaterPirateTower';
import { PaddleShark } from '../entities/units/fishes/PaddleShark';
import { Bat } from '../entities/units/enemies/Bat';
import { Bee } from '../entities/units/enemies/Bee';
import { Imp } from '../entities/units/enemies/Imp';
import { FLYING_ALTITUDE_LEVEL } from '../configs/game';
import { Boat } from '../entities/Boat';
import { BoatLoader } from '../loaders/boat';

/** Side (px) of the test field without a map. */
const FIELD_SIZE = 5000
/** A world wider than this (px) is too big to show at once: see CameraControllerOptions.limit. */
const LARGE_WORLD = 8000
const LARGE_WORLD_MIN_ZOOM = 0.35
/** Water units, by the names used in the map files. */
const FISH = { harpoon: HarpoonShark, paddle: PaddleShark, bomb: BombFish }

export class GameScene extends Scene {
    gamePhysics: GamePhysics
    gameState: GameState
    gameController: GameController
    /** The terrain and its obstacles: paths, heights, where things can be placed. */
    gameMap: GameMap
    /** Camera controls and the minimap, on a map. */
    cameraController?: CameraController
    private minimap?: Minimap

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
        const world = logic
            ? { widthInPixels: logic.width * logic.tile * SCALE, heightInPixels: logic.height * logic.tile * SCALE }
            : { widthInPixels: FIELD_SIZE, heightInPixels: FIELD_SIZE }
        if(config) MapLoader.create(this, config, world)
        this.gameMap = logic ? new GameMap(this, logic, logic.tile * SCALE) : GameMap.flat(this, FIELD_SIZE, FIELD_SIZE)

        this.physics.world.setBounds(0, 0, world.widthInPixels, world.heightInPixels)
        this.cameras.main.setBounds(0, 0, world.widthInPixels, world.heightInPixels)

        const textureKeys = this.textures.getTextureKeys()
        console.log(textureKeys)
        this.gamePhysics = new GamePhysics(this, 2)
        this.gameController = new GameController(this)

        if(logic){
            this.createAnimations()
            this.createMapEntities(logic, world)
        }
        else this.createTestField()
        const castle = this.gameState.castle
        const archery = new Archery(this, castle.x + 200, castle.y + 200, 0, 1, "RED")
        const barrack = new Barracks(this, castle.x + 100, castle.y - 200, 0, 1, "BLUE")
        const goblinHut = new GoblinHut(this, castle.x - 100, castle.y - 200, 0, 1)
        const cave = new Cave(this, castle.x - 100, castle.y - 350, 0, 1)
        const fishHut = new FishHut(this, castle.x - 200, castle.y - 350, 0, 1)
        const monastery = new Monastery(this, castle.x - 200, castle.y + 350, 0, 1, "YELLOW")
        const house1 = new House1(this, castle.x + 200, castle.y + 350, 0, 1, "BLACK")
        const boat = new Boat(this, castle.x - 300, castle.y, 0, 1)
        const warrior = new Warrior(this, castle.x - 200, castle.y, 0, 1, "BLACK")
    }

    update(time: number, delta: number) {
        this.gameMap.syncObstacles(time)
        this.cameraController?.update(delta)
        this.minimap?.update(this.time.now)
        this.gameController.update()
    }

    /** Camera controls, the minimap and the menu of a map. The view starts on `start`, F1, F2, ... show
     * `bases`. */
    private setupCamera(
        world: { widthInPixels: number, heightInPixels: number },
        logic: MapLogicData,
        start: { x: number, y: number },
        bases: { x: number, y: number }[]
    ) {
        let showLock: (locked: boolean) => void = () => {}
        const controller = new CameraController(this, {
            width: world.widthInPixels,
            height: world.heightInPixels,
            getFocus: () => this.gameController.getFocus() ?? bases[0],
            bases,
            limit: world.widthInPixels > LARGE_WORLD
                ? { minZoom: LARGE_WORLD_MIN_ZOOM, showOverview: () => this.minimap?.toggle() }
                : undefined,
            onLockChange: locked => showLock(locked)
        })
        this.cameraController = controller
        this.cameras.main.setBackgroundColor('#47aba9')
        controller.setZoom(CAMERA_ZOOM.DEFAULT)
        this.cameras.main.centerOn(start.x, start.y)
        this.minimap = new Minimap(this, controller, world.widthInPixels, world.heightInPixels, logic, () =>
            this.gamePhysics.factions.filter(Boolean).flatMap(faction => [
                ...faction.buildings.getChildren(), ...faction.units.getChildren()
            ]).filter(object => object.active).map(object => {
                const entity = object as CombatEntity
                return { x: entity.x, y: entity.y, factionId: entity.factionId, isBuilding: entity instanceof Building }
            }), () => this.gamePhysics.resources.getChildren().flatMap(object => {
                const resource = object as Resource
                const kind = resource instanceof Tree ? "tree" : resource instanceof Gold ? "gold"
                    : resource instanceof Pig ? "pig" : resource instanceof Sheep ? "sheep" : undefined
                // A felled tree is a stump: not shown. The mark stands on the feet of the resource.
                return kind && resource.active ? [{ x: resource.x, y: resource.y + resource.getHeight() / 2, kind }] : []
            }))
        showLock = createMapMenu(getSelectedMap()?.key ?? NO_MAP, controller).showLock
    }

    /** A castle, villagers and a few soldiers at every base of the map, plus its bears and fish. The units
     * stand where their base is cleared, below the castle. */
    private createMapEntities(logic: MapLogicData, world: { widthInPixels: number, heightInPixels: number }) {
        const colours = ["BLUE", "RED", "YELLOW", "PURPLE"] as const
        const size = logic.tile * SCALE
        const centre = (x: number, y: number) => ({ x: (x + 0.5) * size, y: (y + 0.5) * size })
        const spawns = [...logic.spawns].sort((a, b) => a.player - b.player)
        const castles = spawns.map(spawn => {
            const point = centre(spawn.x, spawn.y)
            return new Castle(this, point.x, point.y, 0, spawn.player, colours[spawn.player - 1])
        })
        this.gameState = new GameState(this, 1, castles[0])
        spawns.forEach(spawn => {
            const base = centre(spawn.x, spawn.y)
            const colour = colours[spawn.player - 1]
            for(const dx of [-3, 0, 3]) new Pawn(this, base.x + dx * size, base.y + 6 * size, 0, spawn.player, colour)
            for(const dx of [-2, 2]) new Warrior(this, base.x + dx * size, base.y + 9 * size, 0, spawn.player, colour)
            new Archer(this, base.x, base.y + 9 * size, 0, spawn.player, colour)
        })
        this.createMapResources(logic, size)
        // Bears belong to nobody (faction 0).
        for(const [x, y] of logic.bears){
            const point = centre(x, y)
            new Bear(this, point.x, point.y, 0, 0)
        }
        for(const [x, y, player, kind] of logic.fish ?? []){
            const point = centre(x, y)
            new FISH[kind](this, point.x, point.y, 0, player)
        }
        this.gameMap.syncObstacles(0, true)
        // Start on the base of player 1, a little below the castle.
        const bases = castles.map(castle => ({ x: castle.x, y: castle.y }))
        this.setupCamera(world, logic, { x: bases[0].x, y: bases[0].y + 3 * size }, bases)
    }

    /** The trees, gold, sheep and pigs of the map, as the real objects. Each stands on its base cell. */
    private createMapResources(logic: MapLogicData, size: number) {
        for(const item of logic.entities ?? []){
            const x = (item.x + 0.5) * size
            const bottom = (item.y + 1) * size
            const variant = item.variant ?? 0
            const resource = item.type === "tree" ? new Tree(this, x, bottom, 0, variant)
                : item.type === "gold" ? new Gold(this, x, bottom, 0, variant)
                : item.type === "pig" ? new Pig(this, x, bottom, 0)
                : new Sheep(this, x, bottom, 0)
            // Sprites are centred: lift it so that its feet are on the base cell.
            resource.setY(bottom - resource.getHeight() / 2)
        }
    }

    /** The old field without a map (?map=none), with one of nearly everything. */
    private createTestField() {
        createMapMenu(NO_MAP)

        const castle = new Castle(this, 900, 700, 0, 1, "PURPLE")
        this.gameState = new GameState(this, 1, castle)
        this.createAnimations()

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
        new PigSpearGoblin(this, 1120, 550, 0, 2)
        new TorchGoblin(this, 1200, 550, 0, 2)
        new ProjectileHexShaman(this, 1250, 600, 0, 2)
        new SpellHexShaman(this, 1320, 600, 0, 2)
        new Troll(this, 1350, 650, 0, 2)
        new Cave(this, 1350, 300, 0, 2)
        new Bear(this, 1100, 600, 0, 1)
        new Lizard(this, 1000, 700, 0, 2)
        new Snake(this, 1200, 700, 0, 1)
        new Spider(this, 1300, 700, 0, 2)
        new Turtle(this, 1150, 800, 0, 1)
        // new Bat(this, 1150, 500, 1, 2)
        // new Bee(this, 1200, 500, 1, 1)
        // new Imp(this, 1250, 500, 1, 2)
        const goblinHut = new GoblinHut(this, 1450, 550, 0, 2)
        new WoodenFence(this, 1380, 550, 0, 2)
        new FishHut(this, 1450, 750, 0, 1)
        new WaterPirateTower(this, 1550, 750, 0, 1)
        new GroundPirateTower(this, 1650, 750, 0, 1)

        const archery = new Archery(this, 380, 570, 0, 1, 'BLUE')
        const monarch = new Monastery(this, 500, 650, 0, 1, "YELLOW")
        const barrack = new Barracks(this, 300, 300, 0, 1, "PURPLE")
        const house1 = new House1(this, 900, 300, 0, 1, "RED")
        const tower = new Tower(this, 900, 500, 0, 2, "BLUE")
        
        for(let i = 0; i < 5; i++){
            barrack.spawnUnit("WARRIOR")
            archery.spawnUnit("ARCHER")
            goblinHut.spawnUnit("SPEAR_GOBLIN")
        }
        for(let i = 0; i < 10; i++){
            (new BombFish(this, 800, 700, 0, 2)).changeToOnRangedBuildingState(castle);
            (new HarpoonShark(this, 950, 700, 0, 1)).changeToOnRangedBuildingState(castle)
        }

        const tree = new Tree(this, 1000, 300, 0, 0)
        const sheep = new Sheep(this, 1100, 300, 0)
        const pig = new Pig(this, 1200, 300, 0)
        for(let i = 0; i < 6; i++){
            new Gold(this, 800 + 100*i, 400, 0, i)
        }

        this.gameMap.syncObstacles(0, true)
        this.cameras.main.startFollow(pawn, true)
        this.cameras.main.setZoom(0.8)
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
        BoatLoader.loadSpritesheets(this)
    }
    private createAnimations(){
        TerrainLoader.createAnimation(this)
        UnitLoader.createAnimations(this)
        BuildingLoader.createAnimations(this)
        EffectLoader.createAnimations(this)
        ProjectileLoader.createAnimations(this)
        ResourceLoader.createAnimations(this)
        BoatLoader.createAnimation(this)
    }
}
