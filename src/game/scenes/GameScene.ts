import { Scene  } from 'phaser';
import { UnitLoader } from '../loaders/unit';
import { InputController } from '../controllers/InputController';
import { Warrior } from '../entities/units/Warrior';
import { TerrainLoader } from '../loaders/terrain';
import { BuildingLoader } from '../loaders/building';
import { WaterFoam } from '../terrains/WaterFoam';
import { Castle } from '../entities/buildings/Castle';
import { Archery } from '../entities/buildings/Archery';
import { House1 } from '../entities/buildings/House1';
import { Tower } from '../entities/buildings/Tower';
import { Monastery } from '../entities/buildings/Monastery';

export class GameScene extends Scene {
    private warrior!: Warrior
    private inputController!: InputController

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
        TerrainLoader.loadSpritesheets(this)
    }

    create() {
        const textureKeys = this.textures.getTextureKeys()
        console.log("Loaded textures:", textureKeys)
        TerrainLoader.createAnimation(this)
        UnitLoader.createAnimations(this)
        this.inputController = new InputController(this)
        // this.warrior = new Warrior(this, 400, 400, "BLUE")
        
        // WaterFoam.create(this, {
        //     x: 100,
        //     y: 100,
        //     width: 10,
        //     height: 10,
        //     hasMiddle: true
        // })
        new Archery(this, 100, 100, "BLACK")
        new Castle(this, 100, 300, 'BLACK')
        new House1(this, 300, 100, 'BLACK')
        new Tower(this, 500, 100, "BLACK")
        new Monastery(this, 100, 500, "BLACK")
    }
}
