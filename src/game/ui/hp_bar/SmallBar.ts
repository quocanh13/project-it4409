import * as Phaser from "phaser"
import { SIDE_DISTANCE, SMALL_BAR_BASE_SPRITESHEETS, SMALL_BAR_FILL_SPRITESHEETS } from "../../configs/spritesheets/ui/small_bar"
import { DEPTH } from "../../configs/game"

export class SmallBar {
    private start: Phaser.GameObjects.Sprite
    private mid: Phaser.GameObjects.Sprite
    private end: Phaser.GameObjects.Sprite
    private fill: Phaser.GameObjects.Sprite
    static scale: number = SMALL_BAR_BASE_SPRITESHEETS.scale
    static height: number = SMALL_BAR_BASE_SPRITESHEETS.size.height
    static width: number = SMALL_BAR_BASE_SPRITESHEETS.size.width
    private scaleY: number
    private midWidth: number
    private maxFillWidth: number

    constructor(scene: Phaser.Scene, x: number, y: number, scaleX: number, scaleY: number) {
        const width = SmallBar.width
        const height = SmallBar.height
        const scale = SmallBar.scale
        const capWidth = width*scale
        const heightPx = height*scale*scaleY

        this.scaleY = scaleY*scale
        this.midWidth = width*scaleX*scale

        const midX = x + capWidth/2 + this.midWidth/2

        this.start = scene.add.sprite(x, y, SMALL_BAR_BASE_SPRITESHEETS.key, 0)
                        .setScale(scale, scale*scaleY).setDepth(DEPTH.HP_BAR)
        this.mid = scene.add.sprite(midX, y, SMALL_BAR_BASE_SPRITESHEETS.key, 2)
                        .setScale(scale, scale*scaleY).setDepth(DEPTH.HP_BAR)
        this.end = scene.add.sprite(x + capWidth + this.midWidth, y, SMALL_BAR_BASE_SPRITESHEETS.key, 4)
                        .setScale(scale, scale*scaleY).setDepth(DEPTH.HP_BAR)
        this.fill = scene.add.sprite(midX, y, SMALL_BAR_FILL_SPRITESHEETS.key)
                        .setScale(scale, scale*scaleY).setDepth(DEPTH.HP_BAR)

        this.maxFillWidth = this.midWidth + SIDE_DISTANCE*2*scale

        this.mid.setDisplaySize(this.midWidth, heightPx)
        this.fill.setDisplaySize(this.maxFillWidth, heightPx)
    }

    setPosition(x: number, y: number){
        const capWidth = SmallBar.width*SmallBar.scale

        this.start.setPosition(x, y)
        this.mid.setPosition(x + capWidth/2 + this.midWidth/2, y)
        this.end.setPosition(x + capWidth + this.midWidth, y)
        this.fill.setPosition(this.mid.x - (this.maxFillWidth - this.fill.displayWidth)/2, y)
    }

    setFill(percent: number){
        percent = Phaser.Math.Clamp(percent, 0, 1)

        const w = this.maxFillWidth*percent
        const h = SmallBar.height*this.scaleY

        this.fill.setDisplaySize(w, h)
        this.fill.setPosition(this.mid.x - (this.maxFillWidth - w)/2, this.mid.y)
    }

    /** Fades the bar out independently of setVisible(), for an owner hidden by the fog of war. */
    setAlpha(alpha: number){
        this.start.setAlpha(alpha)
        this.mid.setAlpha(alpha)
        this.end.setAlpha(alpha)
        this.fill.setAlpha(alpha)
    }

    setVisible(visible: boolean){
        this.start.setVisible(visible)
        this.mid.setVisible(visible)
        this.end.setVisible(visible)
        this.fill.setVisible(visible)
    }

    destroy(){
        this.start.destroy()
        this.mid.destroy()
        this.end.destroy()
        this.fill.destroy()
    }
}
