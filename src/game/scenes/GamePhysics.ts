import * as Phaser from "phaser"
import { Entity } from "../entities/Entity"
import { Projectile } from "../entities/projectiles/Projectile"
import { Unit } from "../entities/units/Unit"
import { Resource } from "../entities/resources/Resource"
import { Building } from "../entities/buildings/Building"
import { Faction } from "./Faction"
import { UnitCollision } from "../physics/UnitCollision"
import type { GameScene } from "./GameScene"

export class GamePhysics{
    public factions: Faction[] = []
    public resources: Phaser.Physics.Arcade.Group
    /** Pushes overlapping units apart every frame. */
    public unitCollision: UnitCollision

    constructor(
        private scene: Phaser.Scene,
        private numFaction: number
    ){
        this.resources = this.scene.physics.add.group({
            classType: Resource
        })

        for(let factionId = 1; factionId <= this.numFaction; factionId++)
            this.createFaction(factionId)

        // GameScene exposes the collision/pathfinding map as `gameMap`. Passing the old
        // `map` property made UnitCollision silently skip every frame, so units and
        // neutral animals could remain stacked on the same position.
        this.unitCollision = new UnitCollision(
            this.scene,
            () => this.getAllUnits(),
            () => (this.scene as GameScene).gameMap
        )
    }

    getFaction(factionId: number): Faction{
        return this.factions[factionId] ?? this.createFaction(factionId)
    }

    private createFaction(factionId: number): Faction{
        const faction = new Faction(factionId, this.scene)
        this.factions[factionId] = faction

        // Projectiles of a faction can only hit units and buildings of the other factions
        for(const other of this.factions){
            if(!other || other === faction) continue

            this.scene.physics.add.overlap(
                faction.projectiles,
                other.units,
                this.handleProjectileHit
            )
            this.scene.physics.add.overlap(
                faction.projectiles,
                other.buildings,
                this.handleProjectileHit
            )
            this.scene.physics.add.overlap(
                other.projectiles,
                faction.units,
                this.handleProjectileHit
            )
            this.scene.physics.add.overlap(
                other.projectiles,
                faction.buildings,
                this.handleProjectileHit
            )
        }

        return faction
    }

    private handleProjectileHit: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (
        object1,
        object2
    ) => {
        const projectile = object1 as Projectile
        const target = object2 as Entity
        projectile.onCollide(target)
    }

    /** The units of every faction. */
    getAllUnits(): Unit[]{
        const units: Unit[] = []
        for(const faction of this.factions)
            if(faction) for(const unit of faction.units.getChildren()) units.push(unit as Unit)
        return units
    }

    addUnit(unit: Unit){
        this.getFaction(unit.factionId).addUnit(unit)
    }
    addBuilding(building: Building){
        this.getFaction(building.factionId).addBuilding(building)
    }
    addProjectile(projectile: Projectile){
        this.getFaction(projectile.factionId).addProjectile(projectile)
    }
    addResource(resource: Resource){
        this.resources.add(resource)
    }
}
