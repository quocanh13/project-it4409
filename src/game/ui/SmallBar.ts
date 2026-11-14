import * as Phaser from "phaser"
import { SIDE_DISTANCE, SMALL_BAR_BASE_SPRITESHEETS, SMALL_BAR_FILL_SPRITESHEETS } from "../configs/spritesheets/ui/small_bar"

export class SmallBar {
    private start: Phaser.GameObjects.Sprite
    private mid: Phaser.GameObjects.Sprite
    private end: Phaser.GameObjects.Sprite
    private fill: Phaser.GameObjects.Sprite
    static scale: number = SMALL_BAR_BASE_SPRITESHEETS.scale
    static height: number = SMALL_BAR_BASE_SPRITESHEETS.size.height
    static width: number = SMALL_BAR_BASE_SPRITESHEETS.size.width
    private midWidth: number
    private maxFillWidth: number = (SmallBar.height + SIDE_DISTANCE*2)*SmallBar.scale

    constructor(scene: Phaser.Scene, x: number, y: number, midWidth: number) {
        const width = SmallBar.width
        const height = SmallBar.height
        const scale = SmallBar.scale
        this.midWidth = midWidth

        this.start = scene.add.sprite(x, y, SMALL_BAR_BASE_SPRITESHEETS.key, 0)
                        .setScale(scale).setDepth(50)
        this.mid = scene.add.sprite(x + (width + midWidth)*scale/2, y, SMALL_BAR_BASE_SPRITESHEETS.key, 2)
                        .setScale(scale).setDepth(50)
        this.end = scene.add.sprite(x + (width + midWidth)*scale, y, SMALL_BAR_BASE_SPRITESHEETS.key, 4)
                        .setScale(scale).setDepth(50)
        this.fill = scene.add.sprite(x + (width + midWidth)*scale/2, y, SMALL_BAR_FILL_SPRITESHEETS.key)
                        .setScale(scale).setDepth(50)

        this.maxFillWidth = (midWidth + SIDE_DISTANCE*2)*scale

        this.mid.setDisplaySize(midWidth*scale, height*scale)
        this.fill.setDisplaySize(this.maxFillWidth, height*scale)
    }

    setPosition(x: number, y: number){
        const width = SmallBar.width
        const scale = SmallBar.scale

        this.start.setPosition(x, y)
        this.mid.setPosition(x + (width + this.midWidth) * scale / 2, y)
        this.end.setPosition(x + (width + this.midWidth) * scale, y)
        this.fill.setPosition(x - (this.maxFillWidth - this.fill.displayWidth)/2 + (width + this.midWidth) * scale / 2, y)
    }

    setFill(percent: number){
        const width = SmallBar.width
        const height = SmallBar.height
        const scale = SmallBar.scale
        percent = Math.min(1, percent)
        percent = Math.max(0, percent)
        const w = this.maxFillWidth*percent
        const h = height*scale
        this.fill.setDisplaySize(w, h)
        this.fill.setPosition(this.start.x - (this.maxFillWidth - this.fill.displayWidth)/2 + (width + this.midWidth) * scale / 2, this.start.y)
    }

    destroy(){
        this.start.destroy()
        this.mid.destroy()
        this.end.destroy()
        this.fill.destroy()
    }
}