import * as Phaser from "phaser"
import { ANIMAL_INTERVAL, GOLD_INTERVAL, TREE_INTERVAL } from "../configs/game"
import { GOLD_CELLS, MostResources, TREE_CELLS, TREE_CROWN_ROWS } from "../configs/maps"
import { Building } from "../entities/buildings/Building"
import { Castle } from "../entities/buildings/Castle"
import { Gold } from "../entities/resources/Gold"
import { Pig } from "../entities/resources/Pig"
import { Resource } from "../entities/resources/Resource"
import { Sheep } from "../entities/resources/Sheep"
import { Tree } from "../entities/resources/Tree"
import type { MapEntity } from "../types/maps"
import type { GameScene } from "./GameScene"

/** How many cells it tries for one resource, before it picks another one (a big gold needs a lot of room), and in all. When
 * none will do, the next one comes an interval later. */
const TRIES_EACH = 150
const TRIES = 600

type Random = Phaser.Math.RandomDataGenerator

/** A kind of resource that keeps coming to the map. */
interface Kind {
    /** Time (ms) between two of them. */
    interval: number
    isOne(resource: Resource): boolean
    /** Which one comes next. */
    pick(random: Random): Pick<MapEntity, "type" | "variant">
    fits(scene: GameScene, column: number, row: number, variant: number): boolean
}

const KINDS: Record<keyof MostResources, Kind> = {
    animals: {
        interval: ANIMAL_INTERVAL,
        isOne: resource => resource instanceof Sheep || resource instanceof Pig,
        pick: random => ({ type: random.between(0, 1) === 0 ? "sheep" : "pig" }),
        fits: ({ gameMap }, column, row) => gameMap.canPlaceResource(column, row, [1, 1])
    },
    trees: {
        interval: TREE_INTERVAL,
        isOne: resource => resource instanceof Tree,
        pick: random => ({ type: "tree", variant: random.between(0, TREE_CROWN_ROWS.length - 1) }),
        fits: ({ gameMap }, column, row, variant) => gameMap.canPlaceResource(column, row, TREE_CELLS, 1, TREE_CROWN_ROWS[variant])
    },
    golds: {
        interval: GOLD_INTERVAL,
        isOne: resource => resource instanceof Gold,
        pick: random => ({ type: "gold", variant: random.between(0, GOLD_CELLS.length - 1) }),
        // Pawns dig it from its left and right.
        fits: ({ gameMap }, column, row, variant) => gameMap.canPlaceResource(column, row, GOLD_CELLS[variant], 2)
    }
}

/**
 * Brings a resource of one kind, at a random place, to the map every interval while it has fewer than `most` of them.
 * It runs on the time of the match and draws from its own numbers, which start from one number of the match: online
 * every page gets the same resources in the same places (see network/deterministic.ts).
 */
export class ResourceSpawner {
    private readonly random: Random = new Phaser.Math.RandomDataGenerator([String(Math.random())])
    private readonly kind: Kind

    constructor(private scene: GameScene, name: keyof MostResources, readonly most: number, private create: (entity: MapEntity) => void) {
        this.kind = KINDS[name]
        scene.time.addEvent({ delay: this.kind.interval, loop: true, callback: () => this.spawn() })
    }

    count(): number {
        return this.scene.gamePhysics.resources.getChildren().filter(object => object.active && this.kind.isOne(object as Resource)).length
    }

    private spawn(): void {
        if (this.count() >= this.most) return
        const { gameMap } = this.scene
        const castles = this.scene.gamePhysics.factions.flatMap(faction => (faction?.buildings.getChildren() ?? []) as Building[])
            .filter(building => building instanceof Castle && building.active)
        let picked = this.kind.pick(this.random)
        for (let i = 0; i < TRIES; i++) {
            if (i > 0 && i % TRIES_EACH === 0) picked = this.kind.pick(this.random)
            const column = this.random.between(0, gameMap.width - 1), row = this.random.between(0, gameMap.height - 1)
            if (!this.kind.fits(this.scene, column, row, picked.variant ?? 0)) continue
            // Somebody has to be able to walk to it: not on an islet or a hill without a stair.
            const { x, y } = gameMap.cellToWorld(column, row)
            if (!castles.some(castle => gameMap.canReach(castle.x, castle.y + castle.getHeight() / 2, x, y, "land"))) continue
            this.create({ ...picked, x: column, y: row })
            return
        }
    }
}
