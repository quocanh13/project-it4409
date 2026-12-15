import type { Scene } from 'phaser'

const base = import.meta.env.BASE_URL + 'assets/'
const iconFolder = base + 'ui elements/ui elements/icons/'

export const resourceEntries = [
    { key: 'wood', name: 'Gỗ', icon: iconFolder + 'icon_02.png' },
    { key: 'gold', name: 'Vàng', icon: iconFolder + 'icon_03.png' },
    { key: 'meat', name: 'Thịt', icon: iconFolder + 'icon_04.png' }
] as const

export const commandIcons = {
    move: iconFolder + 'icon_07.png',
    attack: iconFolder + 'icon_05.png',
    heal: iconFolder + 'icon_06.png',
    close: base + 'ui/icons/regular_01.png'
}

export function spriteIcon(scene: Scene, texture: string, frameName: string | number = 0): HTMLCanvasElement {
    const frame = scene.textures.getFrame(texture, frameName) ?? scene.textures.getFrame(texture)
    const source = frame.source.image as CanvasImageSource
    const canvas = document.createElement('canvas')
    canvas.width = frame.cutWidth
    canvas.height = frame.cutHeight
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    context.drawImage(source, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, canvas.width, canvas.height)

    const { width, height } = canvas
    const pixels = context.getImageData(0, 0, width, height).data
    let left = width
    let top = height
    let right = -1
    let bottom = -1
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            if (pixels[(y * width + x) * 4 + 3] < 32) continue
            left = Math.min(left, x)
            top = Math.min(top, y)
            right = Math.max(right, x)
            bottom = Math.max(bottom, y)
        }
    }
    if (right < left) return canvas

    const cropped = document.createElement('canvas')
    cropped.width = right - left + 1
    cropped.height = bottom - top + 1
    cropped.setAttribute('aria-hidden', 'true')
    cropped.getContext('2d')!.drawImage(canvas, left, top, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height)
    return cropped
}
