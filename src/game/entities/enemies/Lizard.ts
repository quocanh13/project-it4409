import * as Phaser from "phaser"
import { CavebornUnit } from "./CavebornUnit"

export class Lizard extends CavebornUnit {
    constructor(scene: Phaser.Scene, x: number, y: number) {
        super(scene, x, y, "LIZARD")
    }

    hit(){
        this.play(this.getAnimation("HIT").key, true)
    }
}
