import * as Phaser from "phaser"

/** Side (px) of the squares the sprites are grouped in. */
const CHUNK = 512
/** Room (px) around the view in which sprites stay shown: more than half of the biggest sprite. */
const MARGIN = 320

/**
 * Shows and animates only the scenery near the camera. A large map has more than ten thousand trees, rocks
 * and bushes: drawing and animating all of them every frame is far too slow.
 */
export class SpriteCuller {
    private readonly chunks = new Map<string, Phaser.GameObjects.Sprite[]>()
    private shown = new Set<string>()
    private range = ""

    constructor(scene: Phaser.Scene, sprites: Phaser.GameObjects.Sprite[]) {
        for (const sprite of sprites) {
            const centre = sprite.getCenter()
            const key = `${Math.floor(centre.x! / CHUNK)},${Math.floor(centre.y! / CHUNK)}`
            const chunk = this.chunks.get(key)
            if (chunk) chunk.push(sprite)
            else this.chunks.set(key, [sprite])
            this.show(sprite, false)
        }
        // After the camera has moved for this frame.
        const update = () => this.update(scene.cameras.main)
        scene.events.on(Phaser.Scenes.Events.POST_UPDATE, update)
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, update))
    }

    private update(camera: Phaser.Cameras.Scene2D.Camera): void {
        // From the scroll and zoom of this frame (worldView is only brought up to date when drawing).
        const width = camera.width / camera.zoom
        const height = camera.height / camera.zoom
        const left = camera.scrollX + (camera.width - width) / 2
        const top = camera.scrollY + (camera.height - height) / 2
        const x0 = Math.floor((left - MARGIN) / CHUNK), x1 = Math.floor((left + width + MARGIN) / CHUNK)
        const y0 = Math.floor((top - MARGIN) / CHUNK), y1 = Math.floor((top + height + MARGIN) / CHUNK)
        const range = `${x0},${x1},${y0},${y1}`
        if (range === this.range) return
        this.range = range

        const shown = new Set<string>()
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const key = `${x},${y}`
                if (!this.chunks.has(key)) continue
                shown.add(key)
                if (!this.shown.has(key)) for (const sprite of this.chunks.get(key)!) this.show(sprite, true)
            }
        }
        for (const key of this.shown)
            if (!shown.has(key)) for (const sprite of this.chunks.get(key)!) this.show(sprite, false)
        this.shown = shown
    }

    private show(sprite: Phaser.GameObjects.Sprite, visible: boolean): void {
        sprite.setVisible(visible)
        // A sprite outside the update list does not advance its animation.
        if (visible) sprite.addToUpdateList()
        else sprite.removeFromUpdateList()
    }
}
