import * as Phaser from "phaser"
import { Building } from "../entities/buildings/Building"
import { Entity } from "../entities/Entity"
import { Projectile } from "../entities/projectiles/Projectile"
import { Unit } from "../entities/units/Unit"

export class Faction{
    public readonly units: Phaser.Physics.Arcade.Group
    public readonly buildings: Phaser.Physics.Arcade.Group
    public readonly projectiles: Phaser.Physics.Arcade.Group
    public readonly entities: Phaser.Physics.Arcade.Group

    constructor(
        public readonly factionId: number,
        scene: Phaser.Scene
    ){
        this.units = scene.physics.add.group({
            classType: Unit,
            runChildUpdate: true
        })
        this.buildings = scene.physics.add.group({
            classType: Building
        })
        this.projectiles = scene.physics.add.group({
            classType: Projectile,
            runChildUpdate: true
        })
        this.entities = scene.physics.add.group({
            classType: Entity
        })
    }

    addUnit(unit: Unit){
        this.units.add(unit)
        this.entities.add(unit)
    }
    addBuilding(building: Building){
        this.buildings.add(building)
        this.entities.add(building)
    }
    addProjectile(projectile: Projectile){
        this.projectiles.add(projectile)
    }
}
