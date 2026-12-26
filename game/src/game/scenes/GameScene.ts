import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import { MapLoader } from '../loaders/map';
import { getLayoutIndex, getMostResources, GOLD_CELLS, type MostResources, TREE_CELLS, getSelectedMap, NO_MAP } from '../configs/maps';
import { ResourceSpawner } from './ResourceSpawner';
import { MapEntity, MapLayout, MapLogicData } from '../types/maps';
import { createMapMenu } from '../ui/map_controls';
import { Minimap } from '../ui/Minimap';
import { CameraController } from '../camera/CameraController';
import { Building } from '../entities/buildings/Building';
import { CombatEntity } from '../entities/CombatEntity';
import { Resource } from '../entities/resources/Resource';
import { CAMERA_ZOOM, DEPTH, SCALE } from '../configs/game';
import { GameMap } from '../terrains/GameMap';
import { FlyingUnit } from '../entities/units/FlyingUnit';
import { RangedUnit } from '../entities/units/RangedUnit';
import { Unit } from '../entities/units/Unit';
import { MapEffects } from '../effects/MapEffects';
import { TreeFade } from '../effects/TreeFade';
import { BuildingFade } from '../effects/BuildingFade';
import { showMatchResult } from '../ui/MatchResult';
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
import { FishHut } from '../entities/buildings/FishHut';
import { GroundPirateTower } from '../entities/buildings/GroundPirateTower';
import { WaterPirateTower } from '../entities/buildings/WaterPirateTower';
import { PaddleShark } from '../entities/units/fishes/PaddleShark';
import { Boat } from '../entities/Boat';
import { BoatLoader } from '../loaders/boat';
import { getOnlineRoom, OnlineGame, TICK_MS } from '../network/OnlineGame';
import { getReplay, getReplayStart } from '../network/replay';
import { ReplaySource } from '../network/ReplaySource';
import { ReplayControls } from '../ui/ReplayControls';
import { Entity } from '../entities/Entity';
import { ComputerPlayer } from '../ai/ComputerPlayer';

/** Side (px) of the test field without a map. */
const FIELD_SIZE = 5000
/** A world wider than this (px) is too big to show at once: see CameraControllerOptions.limit. */
const LARGE_WORLD = 8000
const LARGE_WORLD_MIN_ZOOM = 0.35
/** Added to the depth of a unit to draw it over the buildings, still below the flying units. */
const ABOVE_BUILDINGS = DEPTH.BULDING - DEPTH.UNIT + 0.5
/** Water units, by the names used in the map files. */
const FISH = { harpoon: HarpoonShark, paddle: PaddleShark, bomb: BombFish }
/** How far (px) from the castle of the player the boat of the test buildings may lie. */
const TEST_BOAT_RANGE = 3000

/** ?test=1, offline: one of nearly every building stands near the player's castle, and nobody plays the other bases. */
const isTestMatch = () => new URLSearchParams(window.location.search).get('test') === '1'

export class GameScene extends Scene {
    gamePhysics: GamePhysics
    /** The game state of every faction (0: what belongs to nobody). Entities use the one of their own faction
     * (gameStateOf); `gameState` is the one of the player. */
    private factionStates: GameState[] = []
    /** Offline the player is faction 1; online see withFaction. */
    private activeFaction = 1
    private boundToFaction = new WeakSet<Entity>()
    gameController: GameController
    /** The terrain and its obstacles: paths, heights, where things can be placed. */
    gameMap: GameMap
    /** Foam, clouds, dust and splashes, on a map. */
    private effects?: MapEffects
    /** Trees turn see-through when a unit is behind them, on a map. */
    private treeFade?: TreeFade
    /** Buildings turn see-through when a unit is behind them. */
    private buildingFade?: BuildingFade
    /** The win or loss screen was shown (see checkMatchResult). */
    private resultShown = false
    spawners?: Record<keyof MostResources, ResourceSpawner>
    /** Which resource layout of the map is played, and how many it has (see getLayoutIndex). */
    layout = { index: 0, count: 1 }
    /** Camera controls and the minimap, on a map. */
    cameraController?: CameraController
    private minimap?: Minimap
    /** Offline: who plays the other bases. */
    private computers: ComputerPlayer[] = []
    /** Units are drawn over buildings and trees (the "Show Unit" button). */
    unitsOnTop = false
    /** Online play (?online=<room>): every player's page plays the match, in lockstep (see OnlineGame). */
    online?: OnlineGame

    /** The game state of the player; online, the one of the faction whose code runs now. */
    get gameState(): GameState {
        return this.factionStates[this.activeFaction] ?? this.factionStates[0]
    }

    gameStateOf(factionId: number): GameState | undefined {
        return this.factionStates[factionId]
    }

    /** The castles of a faction that stand and are finished. */
    private standingCastles(factionId: number): Castle[] {
        return (this.gamePhysics.factions[factionId]?.buildings.getChildren() ?? [])
            .filter((building): building is Castle => building instanceof Castle && building.active && building.isBuilt())
    }

    /** The standing castle of a unit's faction that is nearest to it, if any. */
    nearestCastle(unit: Unit): Castle | undefined {
        const distance = (castle: Castle) => Phaser.Math.Distance.Squared(unit.x, unit.y, castle.x, castle.y)
        return this.standingCastles(unit.factionId).sort((a, b) => distance(a) - distance(b) || a.networkId - b.networkId)[0]
    }

    /** How long (ms) the step of the game is that runs now. Online it is the same on every page; game.loop.delta
     * is the time of the page's own frames, so nothing in the match may depend on it. */
    get stepMs(): number { return this.online ? TICK_MS : this.game.loop.delta }

    /** Online: the faction whose code runs now; the player's own outside of the match. */
    get activeFactionId() { return this.activeFaction }
    set activeFactionId(factionId: number) { this.activeFaction = factionId }
    /** Online: the game state of every faction. */
    get factionGameStates(): readonly GameState[] { return this.factionStates }

    /** Runs `run` as code of faction `factionId`: what it reads as gameState is that faction's. */
    withFaction<T>(factionId: number, run: () => T): T {
        const previous = this.activeFaction
        this.activeFaction = factionId
        try { return run() } finally { this.activeFaction = previous }
    }

    /** Online, everything an entity does on its own (its updates, animation events, dying, being hit) runs
     * as code of its faction. Offline nothing changes. */
    private bindToFaction(entity: Entity) {
        if (this.boundToFaction.has(entity)) return
        this.boundToFaction.add(entity)
        const object = entity as unknown as Record<string, unknown>
        for (const name of ["preUpdate", "update", "destroy", "takeDamage"]) {
            const method = object[name]
            if (typeof method !== "function") continue
            object[name] = (...args: unknown[]) =>
                this.withFaction((entity as { factionId?: number }).factionId ?? 0, () => method.apply(entity, args))
        }
    }

    /** Online, the scene's timers keep the faction of the code that started them (setTimeout: see
     * deterministic.ts). */
    private keepFactionInClock() {
        const scene = this
        const clock = this.time
        const addEvent = clock.addEvent.bind(clock)
        clock.addEvent = (config: Phaser.Time.TimerEvent | Phaser.Types.Time.TimerEventConfig) => {
            if (config instanceof Phaser.Time.TimerEvent || !config.callback) return addEvent(config)
            const factionId = scene.activeFaction
            const callback = config.callback, callbackScope = config.callbackScope
            return addEvent({
                ...config,
                callbackScope: undefined,
                callback: (...args: unknown[]) => scene.withFaction(factionId, () => callback.apply(callbackScope, args))
            })
        }
    }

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
        if(config){
            MapLoader.load(this, config)
            MapEffects.preload(this)
        }
    }

    create() {
        const config = getSelectedMap()
        const logic: MapLogicData | undefined = config ? this.cache.json.get(config.logicKey) : undefined
        const world = logic
            ? { widthInPixels: logic.width * logic.tile * SCALE, heightInPixels: logic.height * logic.tile * SCALE }
            : { widthInPixels: FIELD_SIZE, heightInPixels: FIELD_SIZE }
        const loaded = config ? MapLoader.create(this, config, world) : undefined
        this.gameMap = logic ? new GameMap(this, logic, logic.tile * SCALE) : GameMap.flat(this, FIELD_SIZE, FIELD_SIZE)
        // A replay is played as an online match whose turns come from the recording.
        const room = logic && config ? getOnlineRoom() ?? (getReplay() ? 'replay' : null) : null
        if(logic && loaded) this.effects = new MapEffects(this, logic, logic.tile * SCALE, loaded.clouds, loaded.scenery)

        this.physics.world.setBounds(0, 0, world.widthInPixels, world.heightInPixels)
        this.cameras.main.setBounds(0, 0, world.widthInPixels, world.heightInPixels)

        this.gamePhysics = new GamePhysics(this, 2)
        this.gameController = new GameController(this)

        if(logic){
            this.createAnimations()
            if(room && config) this.createOnlineMatch(logic, world, room, config.key)
            else this.createMapEntities(logic, world)
        }
        else this.createTestField()
        this.buildingFade = new BuildingFade(this)
        ;(window as unknown as { __gameScene: GameScene }).__gameScene = this
        if(isTestMatch()) this.createTestBuildings(this.gameState.castle, 1)
    }

    /** The buildings, boat and warrior that are tried out near a castle, in mixed colours. */
    private createTestBuildings(castle: Castle, factionId: number) {
        new Archery(this, castle.x + 200, castle.y + 200, 0, factionId, "RED")
        new Barracks(this, castle.x + 100, castle.y - 200, 0, factionId, "BLUE")
        new GoblinHut(this, castle.x - 100, castle.y - 200, 0, factionId)
        new Cave(this, castle.x - 100, castle.y - 350, 0, factionId)
        new FishHut(this, castle.x - 320, castle.y - 350, 0, factionId)
        new Monastery(this, castle.x - 200, castle.y + 350, 0, factionId, "YELLOW")
        new House1(this, castle.x + 200, castle.y + 350, 0, factionId, "BLACK")
        const water = this.gameMap.nearestStand(castle.x, castle.y, "water", TEST_BOAT_RANGE)
        if(water) new Boat(this, water.x, water.y, 0, factionId)
        new Warrior(this, castle.x - 200, castle.y, 0, factionId, "BLACK")
    }

    update(time: number, delta: number) {
        this.gameMap.syncObstacles(time)
        this.gameMap.syncAltitudes()
        // Online this is a step of the match: the rest is done once a frame (see OnlineGame).
        if(this.online) return
        for(const computer of this.computers) computer.update(this.time.now)
        this.frameUpdate(time, delta)
    }

    /** What is no part of the match: the order things are drawn in, effects, camera, minimap, HUD. */
    frameUpdate(_time: number, delta: number) {
        this.sortUnitsByFeet()
        this.treeFade?.update(delta)
        this.buildingFade?.update(delta)
        this.effects?.update(_time, delta)
        this.cameraController?.update(delta)
        this.minimap?.update(this.time.now)
        this.gameController.update()
        this.checkMatchResult()
    }

    /** On a map: the player loses when its last castle falls and wins when no opponent's castle stands. Online the
     * opponents are the other players of the match, not the empty bases of the map; offline, and online
     * alone in a room, every other faction is. Online every page plays the same match (see OnlineGame), so
     * every page reaches the same result without a message. */
    private checkMatchResult() {
        // A replay's viewer is faction 0 (its castle is player 1's): no victory or defeat, ReplayControls names the winners.
        if (this.resultShown || !this.cameraController || this.online?.replaying) return
        const own = this.gameState
        if (!own?.castle) return
        if (this.standingCastles(own.factionId).length === 0) {
            this.resultShown = true
            showMatchResult(false)
            return
        }
        // The one win rule is decidedWinners (also what the match is recorded with, see OnlineGame).
        if (this.decidedWinners(this.online?.players ?? [])?.includes(own.factionId)) {
            this.resultShown = true
            showMatchResult(true)
        }
    }

    /** Who still stands once the match is decided: of the players (online, those of the match; alone in a
     * room, every faction that has a castle), those whose castle stands, once at most one does; null while
     * two or more do. Read in the simulation (see OnlineGame.beginTurn), so every page decides at the same
     * turn. */
    decidedWinners(players: readonly number[]): number[] | null {
        const stands = (factionId: number) => this.standingCastles(factionId).length > 0
        const contenders = players.length > 1 ? [...players]
            : this.gamePhysics.factions.filter(Boolean).map(faction => faction!.factionId).filter(stands)
        const standing = contenders.filter(stands)
        return standing.length <= 1 ? standing : null
    }

    /** On a map, units and resources share the depths from DEPTH.UNIT up to the buildings: the one whose
     * feet stand further down is drawn in front. Resources do not move, they get theirs when created. */
    private feetDepth(footY: number) {
        const p = Math.min(Math.max(footY / this.physics.world.bounds.height, 0), 1)
        return DEPTH.UNIT + (DEPTH.BULDING - DEPTH.UNIT - 1) * p
    }

    /** Flying units stay above everything, and a unit on a building keeps the depth that building gave it. */
    private sortUnitsByFeet() {
        if(!this.cameraController) return
        for(const faction of this.gamePhysics.factions){
            for(const object of faction?.units.getChildren() ?? []){
                const unit = object as Unit
                if(unit instanceof FlyingUnit || (unit instanceof RangedUnit && unit.getRangedBuilding())) continue
                // Units aboard stand on the deck: in front of their boat, the lower ones in front of the upper ones.
                const boat = unit.getBoat()
                const depth = (boat ? this.feetDepth(boat.y + boat.getHeight() / 2) + (unit.y - boat.y + boat.getHeight()) / 10000
                    : this.feetDepth(unit.y + unit.getHeight() / 2)) + (this.unitsOnTop ? ABOVE_BUILDINGS : 0)
                if(unit.depth !== depth) unit.setDepth(depth)
            }
        }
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
                // The mark stands on the feet of the resource.
                return kind && resource.active ? [{ x: resource.x, y: resource.y + resource.getHeight() / 2, kind }] : []
            }))
        showLock = createMapMenu(getSelectedMap()?.key ?? NO_MAP, controller, this.effects, this.layout).showLock
    }

    /** A castle, villagers and a few soldiers at every base of the map, plus its resources and fish. The units
     * stand where their base is cleared, below the castle. Online (`online` gives the layout and the time
     * of the match) the camera is already there; offline the computer plays the other bases. */
    private createMapEntities(logic: MapLogicData, world: { widthInPixels: number, heightInPixels: number },
        online?: { layout: number, time: number }) {
        const colours = ["BLUE", "RED", "YELLOW", "PURPLE"] as const
        const size = logic.tile * SCALE
        const centre = (x: number, y: number) => ({ x: (x + 0.5) * size, y: (y + 0.5) * size })
        const spawns = [...logic.spawns].sort((a, b) => a.player - b.player)
        const castles = spawns.map(spawn => {
            const point = centre(spawn.x, spawn.y)
            return new Castle(this, point.x, point.y, 0, spawn.player, colours[spawn.player - 1])
        })
        this.factionStates[0] = new GameState(this, 0, castles[0])
        spawns.forEach((spawn, i) => this.factionStates[spawn.player] = new GameState(this, spawn.player, castles[i]))
        spawns.forEach(spawn => this.withFaction(spawn.player, () => {
            const base = centre(spawn.x, spawn.y)
            const colour = colours[spawn.player - 1]
            for(const dx of [-3, 0, 3]) new Pawn(this, base.x + dx * size, base.y + 6 * size, 0, spawn.player, colour)
            for(const dx of [-2, 2]) new Warrior(this, base.x + dx * size, base.y + 9 * size, 0, spawn.player, colour)
            new Archer(this, base.x, base.y + 9 * size, 0, spawn.player, colour)
        }))
        const layouts: MapLayout[] = [{ entities: logic.entities ?? [] }, ...logic.layouts ?? []]
        this.layout = { index: online ? Math.min(online.layout, layouts.length - 1) : getLayoutIndex(layouts.length), count: layouts.length }
        this.createMapResources(layouts[this.layout.index].entities, size)
        this.treeFade = new TreeFade(this)
        // The test match keeps the resources it starts with, as it has no computer players.
        if(online || !isTestMatch()) {
            const most = getMostResources(getSelectedMap()?.key ?? NO_MAP)
            const spawner = (name: keyof MostResources) => new ResourceSpawner(this, name, most[name], entity => this.createMapResources([entity], size))
            this.spawners = { animals: spawner("animals"), trees: spawner("trees"), golds: spawner("golds") }
        }
        for(const [x, y, player, kind] of logic.fish ?? []){
            const point = centre(x, y)
            new FISH[kind](this, point.x, point.y, 0, player)
        }
        this.gameMap.syncObstacles(online?.time ?? 0, true)
        if(online) return
        if(!isTestMatch()) this.computers = spawns.slice(1).map(spawn => new ComputerPlayer(this, spawn.player))
        // Start on the base of player 1, a little below the castle.
        const bases = castles.map(castle => ({ x: castle.x, y: castle.y }))
        this.setupCamera(world, logic, { x: bases[0].x, y: bases[0].y + 3 * size }, bases)
    }

    /** Online: the map and the camera at once; the entities when the match starts (see OnlineGame). Every
     * entity is numbered and bound to its faction as it is made. */
    private createOnlineMatch(logic: MapLogicData, world: { widthInPixels: number, heightInPixels: number }, room: string, mapName: string) {
        const size = logic.tile * SCALE
        const bases = [...logic.spawns].sort((a, b) => a.player - b.player)
            .map(spawn => ({ x: (spawn.x + 0.5) * size, y: (spawn.y + 0.5) * size }))
        this.setupCamera(world, logic, { x: bases[0].x, y: bases[0].y + 3 * size }, bases)
        // The player's faction is known when the match starts.
        this.activeFaction = 0
        this.keepFactionInClock()
        const replay = getReplay()
        const source = replay ? new ReplaySource(replay, getReplayStart()) : undefined
        const online = new OnlineGame(this, room, mapName, {
            createMatch: (layout, time) => this.createMapEntities(logic, world, { layout, time }),
            showPlayer: player => {
                const base = bases[player - 1]
                if (base) this.cameras.main.centerOn(base.x, base.y + 3 * size)
            },
            frameUpdate: (time, delta) => this.frameUpdate(time, delta),
            decidedWinners: players => this.decidedWinners(players)
        }, source)
        this.online = online
        if (source) new ReplayControls(source, () => online.currentTurn)
        this.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, (object: Phaser.GameObjects.GameObject) => {
            if (!(object instanceof Entity)) return
            online.register(object)
            this.bindToFaction(object)
        })
    }

    /** The trees, gold, sheep and pigs of the map, as the real objects. Each stands in the middle of the
     * cells the generator kept for it (tools/mapgen/random_map.py): its base cell is the bottom middle one,
     * or the bottom left of the two middle ones when it is an even number of cells wide. They have the
     * height level of that cell. They are drawn by where their feet are (feetDepth), and created from the
     * top of the map down, then left to right, which settles those on the same line. Returns them in the
     * order of `entities`. */
    private createMapResources(entities: MapEntity[], size: number): Resource[] {
        const foot = (item: MapEntity) => ({ x: item.x * size + (item.dx ?? 0), y: item.y * size + (item.dy ?? 0) })
        const ordered = [...entities].sort((a, b) => foot(a).y - foot(b).y || foot(a).x - foot(b).x)
        const created = new Map<MapEntity, Resource>()
        for(const item of ordered){
            const [width] = item.type === "tree" ? TREE_CELLS : item.type === "gold" ? GOLD_CELLS[item.variant ?? 0] : [1]
            const x = (item.x + (width % 2 === 0 ? 1 : 0.5)) * size
            const bottom = (item.y + 1) * size
            const variant = item.variant ?? 0
            const level = this.gameMap.getAltitudeLevelAt((item.x + 0.5) * size, (item.y + 0.5) * size)
            const resource = item.type === "tree" ? new Tree(this, x, bottom, level, variant)
                : item.type === "gold" ? new Gold(this, x, bottom, level, variant)
                : item.type === "pig" ? new Pig(this, x, bottom, level)
                : new Sheep(this, x, bottom, level)
            // Sprites are centred: lift it so that its feet are on the base cell.
            resource.setPosition(x + (item.dx ?? 0), bottom - resource.getHeight() / 2 + (item.dy ?? 0))
            // At once, not with the next step: another resource may look for its place before that.
            ;(resource.body as Phaser.Physics.Arcade.Body).updateFromGameObject()
            resource.setDepth(this.feetDepth(foot(item).y + size))
            if(resource instanceof Tree) this.treeFade?.add(resource)
            created.set(item, resource)
        }
        return entities.map(item => created.get(item)!)
    }

    /** The old field without a map (?map=none), with one of nearly everything. */
    private createTestField() {
        createMapMenu(NO_MAP)

        const castle = new Castle(this, 900, 700, 0, 1, "PURPLE")
        for(const factionId of [0, 1, 2]) this.factionStates[factionId] = new GameState(this, factionId, castle)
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
        const goblinHut = new GoblinHut(this, 1450, 550, 0, 2)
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
            goblinHut.spawnUnit("TROLL")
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
