import * as Phaser from "phaser"
import { CavebornUnit } from "./CavebornUnit"

export class Turtle extends CavebornUnit {
    constructor(scene: Phaser.Scene, x: number, y: number) {
        super(scene, x, y, "TURTLE")
    }

    guardIn(){
        this.play(this.getAnimation("GUARD_IN").key, true)
    }

    guardOut(){
        this.play(this.getAnimation("GUARD_OUT").key, true)
    }
}
