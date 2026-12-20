import * as Phaser from "phaser"
import { Castle } from "../entities/buildings/Castle";
import { ResourceType } from "../types/resources";
import { Resource } from "../entities/resources/Resource";
import { UnitType } from "../types/units";
import { UNIT_PROPERTIES } from "../configs/properties/units";
import { START_RESOURCES } from "../configs/game";
import { BuildingProperty } from "../types/buildings";
import type { TrainingAvailability } from "../ui/EntityInfo";

export interface Capacity{
    max: number,
    current: number
}

export class GameState{
    public archeryCapacity: Capacity = {max: 5, current: 0}
    public barrackCapacity: Capacity = {max: 5, current: 0}
    public monasteryCapacity: Capacity = {max: 5, current: 0}
    public houseCapacity: Capacity = {max: 5, current: 0}
    public caveCapacity: Capacity = {max: 5, current: 0}
    public goblinHutCapacity: Capacity = {max: 5, current: 0}
    public fishHutCapacity: Capacity = {max: 5, current: 0}

    private CAPACITY_MAP: Record<UnitType, Capacity> = {
        "ARCHER": this.archeryCapacity,
        "GNOLL": this.archeryCapacity,
        "WARRIOR": this.barrackCapacity,
        "LANCER": this.barrackCapacity,
        "GNOME": this.barrackCapacity,
        "THIEF": this.barrackCapacity,
        "MINOTAUR": this.barrackCapacity,
        "PANDA": this.caveCapacity,
        "MONK": this.monasteryCapacity,
        "PAWN": this.houseCapacity,
        "BEAR": this.caveCapacity,
        "LIZARD": this.caveCapacity,
        "SNAKE": this.caveCapacity,
        "SPIDER": this.caveCapacity,
        "TURTLE": this.caveCapacity,
        "BAT": this.caveCapacity,
        "BEE": this.caveCapacity,
        "IMP": this.caveCapacity,
        "HARPOON_SHARK": this.fishHutCapacity,
        "BOMB_FISH": this.fishHutCapacity,
        "PADDLE_SHARK": this.fishHutCapacity,
        "SPEAR_GOBLIN": this.goblinHutCapacity,
        "PIG_SPEAR_GOBLIN": this.goblinHutCapacity,
        "TORCH_GOBLIN": this.goblinHutCapacity,
        "PROJECTILE_HEX_SHAMAN": this.archeryCapacity,
        "SPELL_HEX_SHAMAN": this.monasteryCapacity,
        "TROLL": this.goblinHutCapacity,
        "SKULL": this.goblinHutCapacity,
        "BOAT": this.fishHutCapacity
    }

    constructor(
        _scene: Phaser.Scene,
        public factionId: number,
        public castle: Castle,
        public gold: number = START_RESOURCES.GOLD,
        public wood: number = START_RESOURCES.WOOD,
        public meat: number = START_RESOURCES.MEAT,
    ){
    }

    addResource(type: ResourceType | typeof Resource, quantity: number){
        if(type == "GOLD") return this.gold += quantity
        if(type == "SHEEP") return this.meat += quantity
        if(type == "PIG") return this.meat += quantity
        if(type == "TREE") return this.wood += quantity
    }

    canSpawn(unitType: UnitType){
        if(this.meat < UNIT_PROPERTIES[unitType].MEAT) return "MEAT"
        if(this.gold < UNIT_PROPERTIES[unitType].GOLD) return "GOLD"
        if(this.wood < UNIT_PROPERTIES[unitType].WOOD) return "WOOD"
        const capacity = this.CAPACITY_MAP[unitType]
        if(capacity.current + UNIT_PROPERTIES[unitType].CAPACITY > capacity.max) return "CAPACITY"
        return "OK"
    }

    /** Whether the faction can pay for a building, and which resource it lacks if not. */
    canBuild(properties: BuildingProperty): "GOLD" | "MEAT" | "WOOD" | "OK" {
        if(this.meat < properties.MEAT) return "MEAT"
        if(this.gold < properties.GOLD) return "GOLD"
        if(this.wood < properties.WOOD) return "WOOD"
        return "OK"
    }

    /** Pays for a building; only call it after canBuild returned "OK". */
    reserveBuilding(properties: BuildingProperty){
        this.meat -= properties.MEAT
        this.gold -= properties.GOLD
        this.wood -= properties.WOOD
    }

    /** Pays for a unit; only call it after canSpawn returned "OK". The unit takes its capacity when it is made. */
    reserveUnit(unitType: UnitType){
        const unitProperties = UNIT_PROPERTIES[unitType]
        this.meat -= unitProperties.MEAT
        this.gold -= unitProperties.GOLD
        this.wood -= unitProperties.WOOD
    }

    /** Every unit takes capacity from when it is made until it is gone, those of the start of a match too. */
    takeCapacity(unitType: UnitType){
        this.CAPACITY_MAP[unitType].current += UNIT_PROPERTIES[unitType].CAPACITY
    }

    returnCapacity(unitType: UnitType){
        this.CAPACITY_MAP[unitType].current -= UNIT_PROPERTIES[unitType].CAPACITY
    }

    getTrainingAvailability(unitType: UnitType): TrainingAvailability {
        const capacity = this.CAPACITY_MAP[unitType]
        return {
            capacity: { used: capacity.current, max: capacity.max },
            resources: { wood: this.wood, gold: this.gold, meat: this.meat }
        }
    }
}