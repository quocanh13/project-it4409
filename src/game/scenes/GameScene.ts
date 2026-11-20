import { Scene } from 'phaser';
import { UnitLoader } from '../loaders/unit';
import { TerrainLoader } from '../loaders/terrain';
import { BuildingLoader } from '../loaders/building';
import { ProjectileLoader } from '../loaders/projectile';
import { EffectLoader } from '../loaders/effect';
import { UILoader } from '../loaders/ui';
import { ResourceLoader } from '../loaders/resource';
import { Archer } from '../entities/units/Archer';
import { Monk } from '../entities/units/Monk';
import { Unit } from '../entities/units/Unit';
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
import { Cave } from '../entities/buildings/Cave';
import { Bear } from '../entities/units/Bear';
import { Lizard } from '../entities/units/Lizard';
import { Snake } from '../entities/units/Snake';
import { Spider } from '../entities/units/Spider';
import { Turtle } from '../entities/units/Turtle';
import { Gold } from '../entities/resources/Gold';
import { ArcherArrow } from '../entities/projectiles/ArcherArrow';
import { Warrior } from '../entities/units/Warrior';

export class GameScene extends Scene {
    projectiles!: Phaser.Physics.Arcade.Group
    entities!: Phaser.Physics.Arcade.Group
    selectedEntity?: Entity
    private hpBarEntity?: Entity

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
        TerrainLoader.loadSpritesheets(this)
    }

    create() {
        const MAP_WIDTH = 5000
        const MAP_HEIGHT = 5000

        this.physics.world.setBounds(0, 0, MAP_WIDTH, MAP_HEIGHT)
        this.cameras.main.setBounds(0, 0, MAP_WIDTH, MAP_HEIGHT)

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
        BuildingLoader.createAnimations(this)
        EffectLoader.createAnimations(this)
        ResourceLoader.createAnimations(this)

        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            this.hideHpBar()
            if (!this.selectedEntity) return;
            if(this.selectedEntity instanceof Unit)
                this.selectedEntity.changeToMoveSate(pointer.worldX, pointer.worldY);
            this.selectedEntity = undefined
        });

        const warrior = new Warrior(this, 700, 500, 2, "BLACK")
        const warrior1 = new Warrior(this, 600, 500, 2, "RED")
        const archer = new Archer(this, 300, 200, 1, "BLACK")
        const monk = new Monk(this, 200, 200, 1, "BLACK")
        const lancer = new Lancer(this, 100, 100, 1, "BLUE")
        const pawn = new Pawn(this, 600, 600, 1, "RED")
        const archery = new Archery(this, 380, 570, 1, 'BLUE')
        const monarch = new Monastery(this, 500, 650, 1, "YELLOW")
        const barrack = new Barracks(this, 300, 300, 1, "PURPLE")
        const house1 = new House1(this, 900, 300, 1, "RED")
        const tower = new Tower(this, 900, 500, 1, "BLUE")
        const castle = new Castle(this, 900, 700, 1, "PURPLE")

        const tree = new Tree(this, 1000, 300, 0)
        const sheep = new Sheep(this, 1100, 300)

        new Cave(this, 1350, 300, 1)
        new Bear(this, 1100, 600, 1)
        new Lizard(this, 1000, 700, 1)
        new Snake(this, 1200, 700, 1)
        new Spider(this, 1300, 700, 1)
        new Turtle(this, 1150, 800, 1)

        for(let i = 0; i < 6; i++){
            new Gold(this, 800 + 100*i, 400, i)
        }

        this.cameras.main.startFollow(pawn, true)
        this.cameras.main.setZoom(0.8)
    }

    handleEntityClick(entity: Entity) {
        this.hpBarEntity?.hideHpBar()
        entity.showHpBar()
        this.hpBarEntity = entity

        if(this.selectedEntity === undefined){
            this.selectedEntity = entity
            return
        }

        if(this.selectedEntity === entity){
            if(entity instanceof Monk) entity.cancelHeal()
            this.selectedEntity = undefined
            return
        }
        if(this.selectedEntity instanceof Unit)
            this.selectedEntity.changeToUseAbilityState(entity, true)
        this.selectedEntity = undefined
    }

    private hideHpBar(){
        this.hpBarEntity?.hideHpBar()
        this.hpBarEntity = undefined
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
