import type { Scene } from 'phaser'
import { TILEMAP_SPRITESHEETS } from '../configs/spritesheets/terrains/tilemap'

export const BATTLEFIELD_WIDTH = 1500
export const BATTLEFIELD_HEIGHT = 1000

export function createBattlefield(scene: Scene): HTMLCanvasElement {
    const texture = scene.textures.exists('battlefield-ground')
        ? scene.textures.get('battlefield-ground') as Phaser.Textures.CanvasTexture
        : scene.textures.createCanvas('battlefield-ground', BATTLEFIELD_WIDTH / 2, BATTLEFIELD_HEIGHT / 2)!
    const canvas = texture.getCanvas()
    const context = canvas.getContext('2d')!
    const grass = scene.textures.getFrame(TILEMAP_SPRITESHEETS.COLOR1.key, 10)
    const grassImage = grass.source.image as CanvasImageSource
    const size = grass.cutWidth / 2
    context.imageSmoothingEnabled = false
    for (let y = 0; y < canvas.height; y += size) {
        for (let x = 0; x < canvas.width; x += size) {
            context.drawImage(grassImage, grass.cutX, grass.cutY, grass.cutWidth, grass.cutHeight, x, y, size, size)
        }
    }
    context.fillStyle = '#23432f26'
    context.fillRect(0, 0, canvas.width, canvas.height)

    const trails = new Path2D()
    trails.moveTo(-12, 130)
    trails.bezierCurveTo(165, 136, 159, 204, 270, 281)
    trails.bezierCurveTo(365, 347, 412, 356, 504, 354)
    trails.bezierCurveTo(606, 355, 643, 382, 760, 430)
    trails.moveTo(540, -10)
    trails.bezierCurveTo(529, 145, 419, 178, 455, 258)
    trails.quadraticCurveTo(477, 320, 504, 354)
    trails.moveTo(270, 281)
    trails.bezierCurveTo(219, 342, 257, 389, 149, 510)

    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.lineWidth = 22
    context.strokeStyle = '#9b734851'
    context.stroke(trails)
    context.lineWidth = 16
    context.strokeStyle = '#be945877'
    context.stroke(trails)
    texture.refresh()
    scene.add.image(0, 0, texture.key).setOrigin(0).setScale(2).setDepth(-100)
    return canvas
}
