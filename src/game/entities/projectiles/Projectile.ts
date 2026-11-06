import * as Phaser from "phaser"

export abstract class Projectile extends Phaser.Physics.Arcade.Sprite{
    abstract update() : void;
}