import type { Cameras } from 'phaser'
import { Entity } from '../entities/Entity'
import { Building } from '../entities/buildings/Building'
import { CavebornUnit } from '../entities/enemies/CavebornUnit'
import { Unit } from '../entities/units/Units'

const factionColors: Record<string, string> = {
    blue: '#7ee3ff', red: '#ff7a68', purple: '#deb0ff', yellow: '#ffe182', black: '#f0e4d1'
}

export class Minimap {
    private readonly canvas = document.createElement('canvas')
    private readonly context = this.canvas.getContext('2d')!
    private dragPointer?: number

    constructor(
        host: HTMLElement,
        private readonly terrain: HTMLCanvasElement,
        private readonly worldWidth: number,
        private readonly worldHeight: number,
        private readonly camera: Cameras.Scene2D.Camera
    ) {
        const root = document.createElement('section')
        root.className = 'minimap wood-panel'
        const title = document.createElement('h2')
        title.textContent = 'Bản đồ'
        this.canvas.width = 192
        this.canvas.height = Math.round(this.canvas.width * worldHeight / worldWidth)
        this.canvas.tabIndex = 0
        this.canvas.setAttribute('aria-label', 'Bản đồ trận địa. Bấm, kéo hoặc dùng các phím mũi tên để di chuyển camera.')
        this.canvas.addEventListener('pointerdown', event => {
            if (event.button !== 0) return
            this.dragPointer = event.pointerId
            this.canvas.setPointerCapture(event.pointerId)
            this.centerOnPointer(event)
        })
        this.canvas.addEventListener('pointermove', event => {
            if (event.pointerId === this.dragPointer) this.centerOnPointer(event)
        })
        this.canvas.addEventListener('lostpointercapture', () => { this.dragPointer = undefined })
        this.canvas.addEventListener('keydown', event => {
            const direction: Record<string, [number, number]> = {
                ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]
            }
            const offset = direction[event.key]
            if (!offset) return
            event.preventDefault()
            this.camera.centerOn(this.camera.midPoint.x + offset[0] * 100, this.camera.midPoint.y + offset[1] * 100)
        })
        root.append(title, this.canvas)
        host.append(root)
    }

    update(entities: readonly Entity[], selectedUnits: readonly Unit[], selected?: Entity): void {
        const { context, canvas } = this
        const sx = canvas.width / this.worldWidth
        const sy = canvas.height / this.worldHeight
        context.imageSmoothingEnabled = false
        context.drawImage(this.terrain, 0, 0, canvas.width, canvas.height)
        context.fillStyle = '#17213630'
        context.fillRect(0, 0, canvas.width, canvas.height)

        for (const entity of entities) {
            if (!entity.active) continue
            const x = Math.round(entity.x * sx)
            const y = Math.round(entity.y * sy)
            const selectedMarker = entity === selected || (entity instanceof Unit && selectedUnits.includes(entity))
            const radius = entity instanceof Building ? 3 : 2
            const faction = entity.texture.key.split('-', 1)[0]
            context.fillStyle = '#192820'
            context.fillRect(x - radius - 1, y - radius - 1, radius * 2 + 2, radius * 2 + 2)
            context.fillStyle = selectedMarker ? '#ffffff' : factionColors[faction] ?? (entity instanceof CavebornUnit ? '#ffad73' : '#c3c8a0')
            context.fillRect(x - radius, y - radius, radius * 2, radius * 2)
        }

        const viewWidth = this.camera.width / this.camera.zoom
        const viewHeight = this.camera.height / this.camera.zoom
        const left = (this.camera.scrollX + (this.camera.width - viewWidth) / 2) * sx
        const top = (this.camera.scrollY + (this.camera.height - viewHeight) / 2) * sy
        context.strokeStyle = '#fff7d6'
        context.lineWidth = 1.5
        const x = Math.max(1, left)
        const y = Math.max(1, top)
        context.strokeRect(x, y, Math.min(canvas.width - 1, left + viewWidth * sx) - x, Math.min(canvas.height - 1, top + viewHeight * sy) - y)
    }

    private centerOnPointer(event: PointerEvent): void {
        const rect = this.canvas.getBoundingClientRect()
        const x = (event.clientX - rect.left) / rect.width * this.worldWidth
        const y = (event.clientY - rect.top) / rect.height * this.worldHeight
        this.camera.centerOn(x, y)
    }
}
