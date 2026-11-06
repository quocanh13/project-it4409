import { Scene } from 'phaser';
import { UnitLoader } from '../loaders/unit';
import { TerrainLoader } from '../loaders/terrain';
import { BuildingLoader } from '../loaders/building';
import { ProjectileLoader } from '../loaders/projectile';
import { Projectile } from '../entities/projectiles/Projectile';
import { Archer } from '../entities/units/Archer';
import { Warrior } from '../entities/units/Warrior';
import { ArcherArrow } from '../entities/projectiles/ArcherArrow';

export class GameScene extends Scene {
    projectiles!: Phaser.Physics.Arcade.Group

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
        TerrainLoader.loadSpritesheets(this)
    }

    create() {
        const textureKeys = this.textures.getTextureKeys()
        console.log(textureKeys)

        this.projectiles = this.physics.add.group({
            classType: ArcherArrow,
            runChildUpdate: true
        })

        TerrainLoader.createAnimation(this)
        UnitLoader.createAnimations(this)

        // const arrow = new ArcherArrow(this, 200, 200, 400, 400, 200, Math.PI/4)
        // this.projectiles.push(arrow)
        const archer = new Archer(this, 300, 200, "BLACK")
        const warrior = new Warrior(this, 700, 500, "BLACK")
        archer.shoot(warrior)
    }
}
