import { Scene } from 'phaser';
import { UnitLoader } from '../loaders/unit';
import { TerrainLoader } from '../loaders/terrain';
import { BuildingLoader } from '../loaders/building';
import { ProjectileLoader } from '../loaders/projectile';
import { EffectLoader } from '../loaders/effect';
import { UILoader } from '../loaders/ui';
import { Archer } from '../entities/units/Archer';
import { Warrior } from '../entities/units/Warrior';
import { ArcherArrow } from '../entities/projectiles/ArcherArrow';
import { Monk } from '../entities/units/Monk';
import { Unit } from '../entities/units/Units';
import { Lancer } from '../entities/units/Lancer';
import { Pawn } from '../entities/units/Pawn';
import { SmallBar } from '../ui/SmallBar';

export class GameScene extends Scene {
    projectiles!: Phaser.Physics.Arcade.Group
    units!: Phaser.Physics.Arcade.Group
    selectedUnit?: Unit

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
        TerrainLoader.loadSpritesheets(this)
    }

    create() {
        const textureKeys = this.textures.getTextureKeys()
        console.log(textureKeys)

        this.projectiles = this.physics.add.group({
            classType: ArcherArrow,
            runChildUpdate: true
        })

        this.units = this.physics.add.group({
            classType: Unit,
            runChildUpdate: true
        })

        this.physics.add.overlap(
            this.projectiles,
            this.units,
            this.handleProjectileHit,
            undefined,
            this
        )

        TerrainLoader.createAnimation(this)
        UnitLoader.createAnimations(this)
        EffectLoader.createAnimations(this)

        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (!this.selectedUnit) return;

            this.selectedUnit.moveTo(pointer.worldX, pointer.worldY);
            this.selectedUnit = undefined
        });

        const archer = new Archer(this, 300, 200, "BLACK")
        const warrior = new Warrior(this, 700, 500, "BLACK")
        const warrior1 = new Warrior(this, 600, 500, "RED")
        const monk = new Monk(this, 200, 200, "BLACK")
        const lancer = new Lancer(this, 100, 100, "BLUE")
        const pawn = new Pawn(this, 600, 600, "RED")
        const smallbar = new SmallBar(this, 200, 300)
    }

    handleUnitClick(unit: Unit) {
        if(this.selectedUnit === undefined){
            this.selectedUnit = unit
            return
        }

        if(this.selectedUnit === unit){
            if(unit instanceof Monk) unit.cancelHeal()
            this.selectedUnit = undefined
            return
        }
        
        this.selectedUnit.useAbility(unit)
        this.selectedUnit = undefined
    }

    private handleProjectileHit: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (
        object1,
        object2
    ) => {
        const arrow = object1 as ArcherArrow
        const target = object2 as Unit
        if(target == arrow.shooter) return
        target.takeDamage(arrow.shooter)
        arrow.destroy()
    }
}
