import * as Phaser from "phaser"
import { Castle } from "../entities/buildings/Castle";
import { ResourceType } from "../types/resources";
import { Resource } from "../entities/resources/Resource";
import { UnitType } from "../types/units";
import { UNIT_PROPERTIES } from "../configs/properties/units";
import { BuildingProperty } from "../types/buildings";
import type { TrainingAvailability } from "../ui/EntityInfo";

interface Capacity{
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
        "SKULL": this.goblinHutCapacity
    }

    constructor(
        _scene: Phaser.Scene,
        public factionId: number,
        public castle: Castle,
        public gold: number = 100,
        public wood: number = 100,
        public meat: number = 100,
    ){
    }

    addResource(type: ResourceType | typeof Resource, quantity: number){
        console.log(this.gold, this.wood, this.meat)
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
        this.logGameState()
    }

    reserveUnit(unitType: UnitType){
        const unitProperties = UNIT_PROPERTIES[unitType]
        this.meat -= unitProperties.MEAT
        this.gold -= unitProperties.GOLD
        this.wood -= unitProperties.WOOD
        this.CAPACITY_MAP[unitType].current += unitProperties.CAPACITY
        this.logGameState()
    }

    returnCapacity(unitType: UnitType){
        this.CAPACITY_MAP[unitType].current -= UNIT_PROPERTIES[unitType].CAPACITY
        this.logGameState()
    }

    getTrainingAvailability(unitType: UnitType): TrainingAvailability {
        const capacity = this.CAPACITY_MAP[unitType]
        return {
            capacity: { used: capacity.current, max: capacity.max },
            resources: { wood: this.wood, gold: this.gold, meat: this.meat }
        }
    }

    public logGameState(){
        console.log("------------Game State------------------")
        console.log("Gold : " + this.gold)
        console.log("Wood : " + this.wood)
        console.log("Meat : " + this.meat)
        console.log("Archery : " + this.archeryCapacity.current + "/" + this.archeryCapacity.max)
        console.log("Barrack : " + this.barrackCapacity.current + "/" + this.barrackCapacity.max)
        console.log("Monastery : " + this.monasteryCapacity.current + "/" + this.monasteryCapacity.max)
        console.log("House : " + this.houseCapacity.current + "/" + this.houseCapacity.max)
        console.log("Cave : " + this.caveCapacity.current + "/" + this.caveCapacity.max)
        console.log("Goblin Hut : " + this.goblinHutCapacity.current + "/" + this.goblinHutCapacity.max)
        console.log("Fish Hut : " + this.fishHutCapacity.current + "/" + this.fishHutCapacity.max)
        console.log("----------------------------------------")
    }
}