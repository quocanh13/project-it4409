import type { Cameras } from 'phaser'

export class MouseCameraPan {
    private readonly listeners = new AbortController()
    private target?: { x: number, y: number }

    constructor(canvas: HTMLCanvasElement, private readonly camera: Cameras.Scene2D.Camera) {
        const options = { signal: this.listeners.signal }
        canvas.addEventListener('pointermove', event => {
            if (event.pointerType !== 'mouse' || event.buttons !== 0) return
            const rect = canvas.getBoundingClientRect()
            if (!rect.width || !rect.height) return
            this.target = {
                x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
                y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
            }
        }, options)
        canvas.addEventListener('pointerdown', this.clearTarget, options)
        canvas.addEventListener('pointerleave', this.clearTarget, options)
        window.addEventListener('blur', this.clearTarget, options)
    }

    update(): void {
        const target = this.target
        if (!target) return
        this.clearTarget()

        // The canvas acts as a map of the camera's available scroll range.
        const camera = this.camera
        const left = camera.clampX(-Infinity)
        const right = camera.clampX(Infinity)
        const top = camera.clampY(-Infinity)
        const bottom = camera.clampY(Infinity)
        if (left === right && top === bottom) return

        camera.stopFollow()
        camera.setScroll(left + (right - left) * target.x, top + (bottom - top) * target.y)
    }

    destroy(): void {
        this.listeners.abort()
        this.clearTarget()
    }

    private clearTarget = (): void => {
        this.target = undefined
    }
}
