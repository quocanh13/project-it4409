import * as Phaser from "phaser"
import { ANIMAL_INTERVAL } from "../configs/game"
import { Building } from "../entities/buildings/Building"
import { Castle } from "../entities/buildings/Castle"
import { Pig } from "../entities/resources/Pig"
import { Sheep } from "../entities/resources/Sheep"
import type { GameScene } from "./GameScene"

/** How many cells it tries for one animal. When none will do, the next one comes ANIMAL_INTERVAL later. */
const TRIES = 300

/**
 * Brings a sheep or a pig, at a random place, to the map every ANIMAL_INTERVAL while it has fewer than `most` of them.
 * It runs on the time of the match and draws from its own numbers, which start from one number of the match: online
 * every page gets the same animals in the same places (see network/deterministic.ts).
 */
export class AnimalSpawner {
    private readonly random = new Phaser.Math.RandomDataGenerator([String(Math.random())])

    constructor(private scene: GameScene, readonly most: number, private create: (type: "sheep" | "pig", column: number, row: number) => void) {
        scene.time.addEvent({ delay: ANIMAL_INTERVAL, loop: true, callback: () => this.spawn() })
    }

    count(): number {
        return this.scene.gamePhysics.resources.getChildren()
            .filter(resource => resource.active && (resource instanceof Sheep || resource instanceof Pig)).length
    }

    private spawn(): void {
        if (this.count() >= this.most) return
        const { gameMap } = this.scene
        const castles = this.scene.gamePhysics.factions.flatMap(faction => (faction?.buildings.getChildren() ?? []) as Building[])
            .filter(building => building instanceof Castle && building.active)
        const type = this.random.between(0, 1) === 0 ? "sheep" : "pig"
        for (let i = 0; i < TRIES; i++) {
            const column = this.random.between(0, gameMap.width - 1), row = this.random.between(0, gameMap.height - 1)
            if (!gameMap.canPlaceAnimal(column, row)) continue
            // Somebody has to be able to walk to it: not on an islet or a hill without a stair.
            const { x, y } = gameMap.cellToWorld(column, row)
            if (!castles.some(castle => gameMap.canReach(castle.x, castle.y + castle.getHeight() / 2, x, y, "land"))) continue
            this.create(type, column, row)
            return
        }
    }
}
