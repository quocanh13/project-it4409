import { Scene } from 'phaser';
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

export class GameScene extends Scene {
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
    }

    create() {
        const MAP_WIDTH = 5000
        const MAP_HEIGHT = 5000

        this.physics.world.setBounds(0, 0, MAP_WIDTH, MAP_HEIGHT)
        this.cameras.main.setBounds(0, 0, MAP_WIDTH, MAP_HEIGHT)

        const textureKeys = this.textures.getTextureKeys()
        console.log(textureKeys)
        this.gamePhysics = new GamePhysics(this, 2)
        this.gameController = new GameController(this)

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
            goblinHut.spawnUnit("MINOTAUR")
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
