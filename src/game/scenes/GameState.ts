import * as Phaser from "phaser"

export class GameState{
    constructor(
        private scene: Phaser.Scene,
        public factionId: number
    ){
    }
}