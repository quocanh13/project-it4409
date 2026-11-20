import * as Phaser from "phaser"
import { Entity } from "../entities/Entity"
import { Projectile } from "../entities/projectiles/Projectile"
import { Unit } from "../entities/units/Unit"
import { Resource } from "../entities/resources/Resource"
import { Building } from "../entities/buildings/Building"

export class GamePhysics{
    private units: Phaser.Physics.Arcade.Group
    private projectiles: Phaser.Physics.Arcade.Group
    private resources: Phaser.Physics.Arcade.Group
    private buildings: Phaser.Physics.Arcade.Group
    private entities: Phaser.Physics.Arcade.Group

    constructor(
        private scene: Phaser.Scene
    ){
        this.units = this.scene.physics.add.group({
            classType: Unit,
            runChildUpdate: true
        })

        this.projectiles = this.scene.physics.add.group({
            classType: Projectile,
            runChildUpdate: true
        })

        this.resources = this.scene.physics.add.group({
            classType: Resource
        })
        this.buildings = this.scene.physics.add.group({
            classType: Building
        })
        this.entities = this.scene.physics.add.group({
            classType: Entity
        })

        const handleProjectileHit: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (
                object1,
                object2
            ) => {
                const arrow = object1 as Projectile
                const target = object2 as Entity
                if(target == arrow.shooter || target != arrow.target) return
                target.takeDamage(arrow.shooter)
                arrow.destroy()
        }
        this.scene.physics.add.overlap(
            this.projectiles,
            this.entities,
            handleProjectileHit,
            undefined,
            this
        )
    }

    addUnit(unit: Unit) {
        this.units.add(unit)
        this.entities.add(unit)
    }
    addProjectile(projectile: Projectile) {
        this.projectiles.add(projectile)
    }
    addBuilding(building: Building) {
        this.buildings.add(building)
        this.entities.add(building)
    }
    addResource(resource: Resource) {
        this.resources.add(resource)
        this.entities.add(resource)
    }
}