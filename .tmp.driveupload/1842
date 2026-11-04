import { Scene  } from 'phaser';
import { UnitLoader } from '../loaders/unit';
import { InputController } from '../controllers/InpuController';
import { Warrior } from '../entities/units/Warrior';
import { TerrainLoader } from '../loaders/terrain';
import { WaterFoam } from '../terrains/WaterFoam';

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
        TerrainLoader.loadSpritesheets(this)
    }

    create() {
        const textureKeys = this.textures.getTextureKeys()
        console.log("Loaded textures:", textureKeys)
        TerrainLoader.loadAnimation(this)
        this.inputController = new InputController(this)
        this.warrior = new Warrior(this, 400, 400, "BLUE")
        UnitLoader.createAnimations(this)
        WaterFoam.create(this, {
            x: 100,
            y: 100,
            width: 10,
            height: 10,
            hasMiddle: true
        })

    }

    update(_time: number, _delta: number) {
        this.inputController.update(this.warrior)
    }
}
