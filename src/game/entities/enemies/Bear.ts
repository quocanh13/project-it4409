import * as Phaser from "phaser"
import { CavebornUnit } from "./CavebornUnit"

export class Bear extends CavebornUnit {
    constructor(scene: Phaser.Scene, x: number, y: number) {
        super(scene, x, y, "BEAR")
    }
}
