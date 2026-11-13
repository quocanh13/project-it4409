import * as Phaser from "phaser"
import { SIDE_DISTANCE, SMALL_BAR_BASE_SPRITESHEETS, SMALL_BAR_FILL_SPRITESHEETS } from "../configs/spritesheets/ui/small_bar"

export class SmallBar {
    private start: Phaser.GameObjects.Sprite
    private mid: Phaser.GameObjects.Sprite
    private end: Phaser.GameObjects.Sprite
    private fill: Phaser.GameObjects.Sprite
    static scale: number = SMALL_BAR_BASE_SPRITESHEETS.scale
    static size: number = SMALL_BAR_BASE_SPRITESHEETS.size.width
    static maxFillWidth: number = (SmallBar.size + SIDE_DISTANCE*2)*SmallBar.scale

    constructor(scene: Phaser.Scene, x: number, y: number) {
        this.start = scene.add.sprite(x, y, SMALL_BAR_BASE_SPRITESHEETS.key, 0)
                        .setScale(SmallBar.scale)
        this.mid = scene.add.sprite(x + SmallBar.size*SmallBar.scale, y, SMALL_BAR_BASE_SPRITESHEETS.key, 2)
                        .setScale(SmallBar.scale)
        this.end = scene.add.sprite(x + SmallBar.size*SmallBar.scale*2, y, SMALL_BAR_BASE_SPRITESHEETS.key, 4)
                        .setScale(SmallBar.scale)
        this.fill = scene.add.sprite(x + SmallBar.size*SmallBar.scale, y, SMALL_BAR_FILL_SPRITESHEETS.key)
                        .setScale(SmallBar.scale)

        this.fill.setDisplaySize(SmallBar.maxFillWidth, SmallBar.size*SmallBar.scale)
    }

    setPosition(x: number, y: number){
        this.start.setPosition(x, y)
        this.mid.setPosition(x + SmallBar.size*SmallBar.scale, y)
        this.end.setPosition(x + SmallBar.size*SmallBar.scale*2, y)
        this.fill.setPosition(x + SmallBar.size*SmallBar.scale - (SmallBar.maxFillWidth - this.fill.displayWidth)/2, y)
    }

    setFill(percent: number){
        percent = Math.min(1, percent)
        percent = Math.max(0, percent)
        const w = SmallBar.maxFillWidth*percent
        const h = SmallBar.size*SmallBar.scale
        this.fill.setDisplaySize(w, h)
        this.fill.setPosition(this.start.x + SmallBar.size*SmallBar.scale - (SmallBar.maxFillWidth - this.fill.displayWidth)/2, this.start.y)
    }

    destroy(){
        this.start.destroy()
        this.mid.destroy()
        this.end.destroy()
        this.fill.destroy()
    }
}