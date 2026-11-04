import { Scene } from 'phaser';
import { UnitLoader } from '../loaders/unit';
import { TerrainLoader } from '../loaders/terrain';
import { BuildingLoader } from '../loaders/building';

export class GameScene extends Scene {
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
    }
}
