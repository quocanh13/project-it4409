import * as Phaser from "phaser"

/** A rectangle in the pixels of a texture frame. */
export interface FrameRect {
    left: number,
    top: number,
    right: number,
    bottom: number
}

/** Pixels with less alpha are shadows or anti-aliasing, not the object itself. */
const SOLID_ALPHA = 200

const cache = new Map<string, FrameRect>()

/**
 * The part of a texture frame that is actually drawn (solid pixels), so that a sprite whose frame has
 * empty rows around the art (most Tiny Swords sheets) can be measured. Computed once per frame.
 */
export function getOpaqueBounds(scene: Phaser.Scene, texture: string, frameName: string | number): FrameRect {
    const key = `${texture}#${frameName}`
    const cached = cache.get(key)
    if (cached) return cached

    const frame = scene.textures.getFrame(texture, frameName)
    const width = frame.cutWidth
    const height = frame.cutHeight
    const whole = { left: 0, top: 0, right: width, bottom: height }
    const image = frame.source.image as CanvasImageSource | undefined
    const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
    if (!image || !context || width === 0 || height === 0) return whole

    context.canvas.width = width
    context.canvas.height = height
    context.drawImage(image, frame.cutX, frame.cutY, width, height, 0, 0, width, height)
    const alpha = context.getImageData(0, 0, width, height).data

    let left = width, top = height, right = -1, bottom = -1
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (alpha[(y * width + x) * 4 + 3] < SOLID_ALPHA) continue
            if (x < left) left = x
            if (x > right) right = x
            if (y < top) top = y
            if (y > bottom) bottom = y
        }
    }
    const bounds = right < 0 ? whole : { left, top, right: right + 1, bottom: bottom + 1 }
    cache.set(key, bounds)
    return bounds
}
