import * as Phaser from "phaser"

export class GameState{
    allyProjectiles: Phaser.Physics.Arcade.Group
    allies: Phaser.Physics.Arcade.Group

    enemies: Phaser.Physics.Arcade.Group
    enemyProjectiles: Phaser.Physics.Arcade.Group

    constructor(
        private scene: Phaser.Scene,
        public factionId: number
    ){
    }
}