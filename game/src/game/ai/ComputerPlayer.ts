import * as Phaser from "phaser"
import { PLACEABLE_BUILDINGS, type PlaceableBuildingType } from "../configs/buildable"
import { Archery } from "../entities/buildings/Archery"
import { Barracks } from "../entities/buildings/Barracks"
import type { Building } from "../entities/buildings/Building"
import { Castle } from "../entities/buildings/Castle"
import { FishHut } from "../entities/buildings/FishHut"
import { House1 } from "../entities/buildings/House1"
import { Monastery } from "../entities/buildings/Monastery"
import { Tower } from "../entities/buildings/Tower"
import { Gold } from "../entities/resources/Gold"
import { Pig } from "../entities/resources/Pig"
import type { Resource } from "../entities/resources/Resource"
import { Sheep } from "../entities/resources/Sheep"
import { Tree } from "../entities/resources/Tree"
import { Pawn } from "../entities/units/soldiers/Pawn"
import { IdleState } from "../entities/units/states/UnitState"
import type { Unit } from "../entities/units/Unit"
import type { GameScene } from "../scenes/GameScene"
import type { UnitType } from "../types/units"

/** How often (ms) the computer looks at its base and its army. */
const THINK_INTERVAL = 1000
const MAX_PAWNS = 9
/** How far (px) its pawns go for a resource. */
const GATHER_RANGE = 1600
/** The first attack comes after this time (ms), with this many units; each one after it has WAVE_GROWTH more. */
const FIRST_ATTACK = 5 * 60_000
const FIRST_WAVE = 8, WAVE_GROWTH = 4, MAX_WAVE = 24
const TIME_BETWEEN_ATTACKS = 90_000
/** Enemies this near (px) to its castle are attacked by every soldier at home. */
const HOME_RANGE = 800
/** Healers keep this near (px) to the soldiers they go with. */
const ESCORT_RANGE = 200
/** Free ground (px) it leaves around a building, so that units get through; less where there is no room for it. */
const BUILDING_GAPS = [96, 48, 0]

type Step = { type: PlaceableBuildingType, building: new (...args: never[]) => Building, army: number }
/** What it builds, in this order, each once its army has that many soldiers. */
const LAND_PLAN: Step[] = [
    { type: "HOUSE1", building: House1, army: 0 },
    { type: "BARRACKS", building: Barracks, army: 0 },
    { type: "ARCHERY", building: Archery, army: 6 },
    { type: "MONASTERY", building: Monastery, army: 12 },
    { type: "BARRACKS", building: Barracks, army: 16 },
    { type: "TOWER", building: Tower, army: 20 },
    { type: "ARCHERY", building: Archery, army: 22 },
    { type: "BARRACKS", building: Barracks, army: 34 }
]
/** When no opponent can be reached on foot: water creatures, which swim and walk. */
const ISLAND_PLAN: Step[] = [
    { type: "HOUSE1", building: House1, army: 0 },
    { type: "FISH_HUT", building: FishHut, army: 0 },
    { type: "FISH_HUT", building: FishHut, army: 9 },
    { type: "TOWER", building: Tower, army: 13 },
    { type: "FISH_HUT", building: FishHut, army: 15 },
    { type: "FISH_HUT", building: FishHut, army: 24 }
]
/** What each building trains, in turn. */
const ARMY: { building: Step["building"], units: UnitType[], most?: number }[] = [
    { building: Barracks, units: ["WARRIOR", "LANCER", "WARRIOR"] },
    { building: Archery, units: ["ARCHER"] },
    { building: Monastery, units: ["MONK"], most: 2 },
    { building: FishHut, units: ["PADDLE_SHARK", "HARPOON_SHARK", "BOMB_FISH"] }
]

/**
 * Plays a base of an offline match, by the player's own rules: it gathers, pays, builds and trains like the player, and
 * gives its units the same orders. It has no more resources than the player and sees the whole map.
 */
export class ComputerPlayer {
    private nextThought = 0
    private nextAttack?: number
    private waveSize = FIRST_WAVE
    /** The soldiers of the attack under way. */
    private attackers: Unit[] = []
    private trained = 0
    /** Kinds of buildings there was no room for: it goes on without them. */
    private noRoomFor = new Set<PlaceableBuildingType>()

    constructor(private scene: GameScene, private factionId: number) {}

    update(now: number): void {
        this.nextAttack ??= now + FIRST_ATTACK
        if (now < this.nextThought) return
        this.nextThought = now + THINK_INTERVAL
        const castle = this.buildings.find(building => building instanceof Castle && building.isBuilt())
        if (!castle) return
        const units = (this.scene.gamePhysics.factions[this.factionId].units.getChildren() as Unit[]).filter(unit => unit.active)
        const pawns = units.filter((unit): unit is Pawn => unit instanceof Pawn)
        const army = units.filter(unit => !(unit instanceof Pawn))
        const threat = this.findThreat(castle)
        this.gather(pawns)
        this.grow(castle, pawns.length, army, threat !== undefined)
        this.fight(now, castle, army, threat)
    }

    private get buildings(): Building[] {
        return (this.scene.gamePhysics.factions[this.factionId].buildings.getChildren() as Building[]).filter(building => building.active)
    }

    // ---------------------------------------------------------------- the base
    /** Sends idle pawns to the resource that has the fewest of them for how much of it is needed. */
    private gather(pawns: Pawn[]): void {
        const kinds = [
            { action: "TREE", share: 4, find: (pawn: Pawn): Resource | undefined => pawn.findResource(Tree, GATHER_RANGE) },
            { action: "GOLD", share: 3, find: (pawn: Pawn): Resource | undefined => pawn.findResource(Gold, GATHER_RANGE) },
            { action: "SHEEP", share: 1.5, find: (pawn: Pawn): Resource | undefined =>
                pawn.findResource(Sheep, GATHER_RANGE) ?? pawn.findResource(Pig, GATHER_RANGE) }
        ]
        const idle = pawns.filter(pawn => pawn.unitState instanceof IdleState && !pawn.isHiding())
        const busy = pawns.filter(pawn => !idle.includes(pawn))
        const workers = kinds.map(kind => busy.filter(pawn => pawn.actionType === kind.action).length)
        for (const pawn of idle) {
            const order = kinds.map((_, i) => i).sort((a, b) => workers[a] / kinds[a].share - workers[b] / kinds[b].share || a - b)
            for (const i of order) {
                const resource = kinds[i].find(pawn)
                if (!resource) continue
                pawn.orderTarget(resource)
                workers[i]++
                break
            }
        }
    }

    /** Trains pawns, builds what its plan says and trains soldiers with what is left. */
    private grow(castle: Building, pawns: number, army: Unit[], threatened: boolean): void {
        const { buildings } = this
        const house = buildings.find(building => building instanceof House1 && building.isBuilt())
        if (house && !house.getTraining() && pawns < MAX_PAWNS) house.trainUnit("PAWN")
        const standing = [...buildings]
        const next = this.plan(castle).find(step => {
            const at = standing.findIndex(building => building instanceof step.building)
            if (at >= 0) standing.splice(at, 1)
            return at < 0 && !this.noRoomFor.has(step.type)
        })
        // It saves for the next building rather than spend it on soldiers, unless it needs them now.
        if (next && army.length >= next.army && !threatened && !this.build(next.type, castle)) return
        for (const { building: BuildingClass, units, most } of ARMY) {
            for (const building of buildings) {
                if (!(building instanceof BuildingClass) || (building.getTraining()?.waiting ?? -1) >= 1) continue
                const type = units[this.trained % units.length]
                if (most !== undefined && army.filter(unit => unit.getUnitType() === type).length >= most) continue
                if (building.trainUnit(type) === "OK") this.trained++
            }
        }
    }

    private plan(castle: Building): Step[] {
        return this.enemyCastles(castle).some(enemy => this.canWalk(castle, enemy)) ? LAND_PLAN : ISLAND_PLAN
    }

    /** Places a building near the castle; false when it cannot pay for it yet. */
    private build(type: PlaceableBuildingType, castle: Building): boolean {
        const { size, properties } = PLACEABLE_BUILDINGS[type]
        if (this.scene.gameStateOf(this.factionId)?.canBuild(properties) !== "OK") return false
        const first = this.buildings.length * 5
        for (const gap of BUILDING_GAPS) for (let radius = 240; radius <= 680; radius += 55) for (let i = 0; i < 24; i++) {
            const angle = (first + i) * Math.PI / 12
            const x = castle.x + Math.cos(angle) * radius, y = castle.y + size.height / 2 + Math.sin(angle) * radius
            if (gap && !this.scene.gameMap.canPlaceObject(x, y - size.height / 2, size.width + gap, size.height + gap)) continue
            if (this.scene.gameController.placeBuilding(type, x, y, this.factionId) === "OK") return true
        }
        this.noRoomFor.add(type)
        return true
    }

    // ---------------------------------------------------------------- the army
    private fight(now: number, castle: Building, army: Unit[], threat?: Unit): void {
        this.attackers = this.attackers.filter(unit => unit.active)
        const home = army.filter(unit => !this.attackers.includes(unit))
        for (const unit of home) {
            if (!(unit.unitState instanceof IdleState)) continue
            // Its units are not told to hold: nobody watches over them, so they answer who hits them.
            if (threat && !unit.isHealer() && unit.canGetTo(threat)) unit.orderTarget(threat, false)
            // Who followed an enemy too far comes back.
            else if (!threat && Phaser.Math.Distance.Between(unit.x, unit.y, castle.x, castle.y) > HOME_RANGE) this.sendHome(unit, castle)
        }
        if (!threat && this.attackers.length === 0 && now >= this.nextAttack!) {
            // Units that cannot get there (on foot to another island) stay at home.
            const ready = this.enemyCastles(castle).map(enemy => home.filter(unit => this.canWalk(castle, enemy, unit)))
                .find(units => units.filter(unit => !unit.isHealer()).length >= this.waveSize)
            if (ready) {
                this.attackers = ready.slice(0, this.waveSize)
                this.waveSize = Math.min(this.waveSize + WAVE_GROWTH, MAX_WAVE)
            }
        }
        if (this.attackers.length === 0) return
        this.nextAttack = now + TIME_BETWEEN_ATTACKS
        const leader = this.attackers.find(unit => !unit.isHealer())
        const target = leader && this.enemyCastles(castle).find(enemy => this.canWalk(castle, enemy, leader))
        if (!target) {
            // Nobody left to attack, or only healers left: the rest goes home.
            for (const unit of this.attackers) this.sendHome(unit, castle)
            this.attackers = []
            return
        }
        for (const unit of this.attackers) {
            if (!(unit.unitState instanceof IdleState)) continue
            if (!unit.isHealer()) unit.orderTarget(target, false)
            else if (Phaser.Math.Distance.Between(unit.x, unit.y, leader.x, leader.y) > ESCORT_RANGE) unit.orderMove(leader.x, leader.y)
        }
    }

    private sendHome(unit: Unit, castle: Building): void {
        unit.orderMove(castle.x, castle.y + castle.getHeight())
    }

    /** The enemy unit nearest to the castle that is near it. Animals do not count. */
    private findThreat(castle: Building): Unit | undefined {
        let threat: Unit | undefined
        let least = HOME_RANGE
        for (const faction of this.scene.gamePhysics.factions) {
            if (!faction || faction.factionId === 0 || faction.factionId === this.factionId) continue
            for (const object of faction.units.getChildren()) {
                const unit = object as Unit
                const distance = Phaser.Math.Distance.Between(unit.x, unit.y, castle.x, castle.y)
                if (!unit.active || unit.getBoat() || distance >= least) continue
                threat = unit
                least = distance
            }
        }
        return threat
    }

    /** The standing castles of the others, the nearest first. */
    private enemyCastles(from: Building): Building[] {
        const distance = (castle: Building) => Phaser.Math.Distance.Squared(castle.x, castle.y, from.x, from.y)
        return this.scene.gamePhysics.factions
            .filter(faction => faction && faction.factionId !== this.factionId)
            .flatMap(faction => faction.buildings.getChildren() as Building[])
            .filter(building => building instanceof Castle && building.active)
            .sort((a, b) => distance(a) - distance(b))
    }

    private canWalk(from: Building, to: Building, unit?: Unit): boolean {
        const layer = unit ? unit.getMovementLayer() : "land"
        const foot = (building: Building) => building.y + building.getHeight() / 2 - 1
        return !layer || this.scene.gameMap.canReach(from.x, foot(from), to.x, foot(to), layer)
    }
}
