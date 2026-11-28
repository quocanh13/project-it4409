import * as Phaser from "phaser"
import { Castle } from "../entities/buildings/Castle";
import { ResourceType } from "../types/resources";
import { Resource } from "../entities/resources/Resource";

export class GameState{
    constructor(
        private scene: Phaser.Scene,
        public factionId: number,
        public castle: Castle,
        public gold: number = 100,
        public wood: number = 100,
        public meat: number = 100
    ){
    }

    addResource(type: ResourceType | typeof Resource, quantity: number){
        console.log(this.gold, this.wood, this.meat)
        if(type == "GOLD") return this.gold += quantity
        if(type == "SHEEP") return this.meat += quantity
        if(type == "TREE") return this.wood += quantity
    }
}