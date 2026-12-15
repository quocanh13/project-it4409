import * as Phaser from "phaser"
import { FRAMERATE_RATIO } from "../configs/game"
import { MAP_DEPTH } from "../configs/maps"
import { SpriteCuller } from "../loaders/SpriteCuller"
import { MapGridData } from "../types/maps"
import { Unit } from "../entities/units/Unit"
import type { GameScene } from "../scenes/GameScene"

const FOAM = { key: "map-foam", path: "/assets/terrain/tileset/water_foam.png", frame: 192, frames: 16 }
const DUST = { key: "map-dust", path: "/assets/particle fx/dust_01.png", frame: 64, frames: 8 }
const SPLASH = { key: "map-splash", path: "/assets/particle fx/water splash.png", frame: 192, frames: 9 }

/** Where the effects sit in depth: foam under the ground, puffs just under the units, cloud shadows over all. */
const DEPTHS = { foam: MAP_DEPTH.WATER + 0.5, dust: 44, splash: 43, cloudShadow: 200 }
/** A unit leaves a puff at most this often (ms), and only when it moves faster than this (px/s). */
const PUFF_INTERVAL = 170
const PUFF_MIN_SPEED = 12
/** The most puffs alive at once. */
const MAX_PUFFS = 70
/** Clouds: one per this many px² of map (at least MIN_CLOUDS, at most MAX_CLOUDS), speed range (px/s). */
const CLOUD_AREA = 480 * 480 * 32
const MIN_CLOUDS = 8
const MAX_CLOUDS = 70
const CLOUD_SPEED = { min: 5, max: 14 }
/** Offset (px) of a cloud's shadow on the ground. */
const CLOUD_SHADOW = { x: 90, y: 150, alpha: 0.11 }

interface Cloud {
    sprite: Phaser.GameObjects.Sprite,
    shadow: Phaser.GameObjects.Sprite,
    speed: number
}

/**
 * Life on a map:
 * - white foam that ripples along every coast (always on);
 * - clouds that drift across the map, each with a soft shadow on the ground;
 * - dust behind running units and splashes behind swimming ones;
 * - ducks that bob on the water.
 * Everything but the foam can be switched off (setEnabled), for slow machines.
 */
export class MapEffects {
    enabled = true
    private readonly clouds: Cloud[] = []
    private readonly ducks: Phaser.Tweens.Tween[] = []
    private readonly lastPuff = new WeakMap<Unit, number>()
    private puffs = 0
    private nextLook = 0

    /** Loads the sheets of the effects. Call in preload(). */
    static preload(scene: Phaser.Scene): void {
        for (const sheet of [FOAM, DUST, SPLASH])
            scene.load.spritesheet(sheet.key, sheet.path, { frameWidth: sheet.frame, frameHeight: sheet.frame })
    }

    /**
     * @param grid     the terrain of the map: foam goes on every land cell next to water
     * @param clouds   the cloud sprites the map file brought along; they are moved about and added to
     * @param scenery  the other sprites of the map: its ducks bob
     */
    constructor(
        private scene: GameScene,
        grid: MapGridData,
        cellSize: number,
        clouds: Phaser.GameObjects.Sprite[],
        scenery: Phaser.GameObjects.Sprite[]
    ) {
        this.createAnimations()
        this.createFoam(grid, cellSize)
        this.createClouds(clouds)
        this.bobDucks(scenery)
    }

    update(time: number, delta: number): void {
        if (!this.enabled) return
        const step = Math.min(delta, 100) / 1000
        const width = this.scene.gameMap.widthInPixels
        for (const cloud of this.clouds) {
            cloud.sprite.x += cloud.speed * step
            if (cloud.sprite.x - cloud.sprite.displayWidth / 2 > width) cloud.sprite.x = -cloud.sprite.displayWidth / 2
            cloud.shadow.setPosition(cloud.sprite.x + CLOUD_SHADOW.x, cloud.sprite.y + CLOUD_SHADOW.y)
        }
        if (time >= this.nextLook) {
            this.nextLook = time + 90
            this.leavePuffs(time)
        }
    }

    setEnabled(enabled: boolean): void {
        this.enabled = enabled
        for (const cloud of this.clouds) {
            cloud.sprite.setVisible(enabled)
            cloud.shadow.setVisible(enabled)
        }
        for (const tween of this.ducks) enabled ? tween.resume() : tween.pause()
    }

    // ---------------------------------------------------------------- foam
    private createAnimations(): void {
        const make = (key: string, sheet: typeof FOAM, frameRate: number, repeat: number) => {
            if (this.scene.anims.exists(key)) return
            this.scene.anims.create({
                key,
                frames: this.scene.anims.generateFrameNumbers(sheet.key, { start: 0, end: sheet.frames - 1 }),
                frameRate: frameRate * FRAMERATE_RATIO,
                repeat
            })
        }
        make("map-foam", FOAM, 9, -1)
        make("map-dust", DUST, 16, 0)
        make("map-splash", SPLASH, 14, 0)
    }

    /** One foam sprite under every land cell that touches water (also by a corner): its ripples show on the
     * water around the coast, the rest is covered by the ground. */
    private createFoam(grid: MapGridData, cellSize: number): void {
        const sprites: Phaser.GameObjects.Sprite[] = []
        const scale = (cellSize * 3) / FOAM.frame
        const water = (x: number, y: number) => y < 0 || x < 0 || y >= grid.height || x >= grid.width || grid.heights[y][x] < 0
        for (let y = 0; y < grid.height; y++) {
            for (let x = 0; x < grid.width; x++) {
                if (grid.heights[y][x] < 0) continue
                let coast = false
                for (let dy = -1; dy <= 1 && !coast; dy++)
                    for (let dx = -1; dx <= 1 && !coast; dx++)
                        coast = (dx !== 0 || dy !== 0) && water(x + dx, y + dy)
                if (!coast) continue
                const sprite = this.scene.add.sprite((x + 0.5) * cellSize, (y + 0.5) * cellSize, FOAM.key)
                    .setScale(scale).setDepth(DEPTHS.foam)
                // Every sprite starts at another frame, so that the foam does not pulse in step.
                sprite.play({ key: "map-foam", startFrame: Phaser.Math.Between(0, FOAM.frames - 1) })
                sprites.push(sprite)
            }
        }
        new SpriteCuller(this.scene, sprites)
    }

    // ---------------------------------------------------------------- clouds
    private createClouds(existing: Phaser.GameObjects.Sprite[]): void {
        if (existing.length === 0) return
        const world = this.scene.gameMap
        const wanted = Phaser.Math.Clamp(Math.round(world.widthInPixels * world.heightInPixels / CLOUD_AREA), MIN_CLOUDS, MAX_CLOUDS)
        for (let i = 0; i < Math.max(wanted, existing.length); i++) {
            const template = existing[i % existing.length]
            const sprite = i < existing.length ? template
                : this.scene.add.sprite(0, 0, template.texture.key, template.frame.name).setScale(template.scale).setDepth(template.depth)
            if (sprite !== template) sprite.setFlipX(Math.random() < 0.5)
            sprite.setPosition(Math.random() * world.widthInPixels, Math.random() * world.heightInPixels)
            const shadow = this.scene.add.sprite(0, 0, sprite.texture.key, sprite.frame.name)
                .setScale(sprite.scaleX, sprite.scaleY * 0.8).setFlipX(sprite.flipX)
                .setTint(0x000000).setAlpha(CLOUD_SHADOW.alpha).setDepth(DEPTHS.cloudShadow)
            this.clouds.push({
                sprite,
                shadow,
                speed: Phaser.Math.FloatBetween(CLOUD_SPEED.min, CLOUD_SPEED.max)
            })
        }
    }

    // ---------------------------------------------------------------- ducks
    private bobDucks(scenery: Phaser.GameObjects.Sprite[]): void {
        for (const sprite of scenery) {
            if (!sprite.texture.key.endsWith(":rubber_duck") && !sprite.texture.key.endsWith(":duck")) continue
            this.ducks.push(this.scene.tweens.add({
                targets: sprite,
                y: sprite.y + 2.5,
                duration: Phaser.Math.Between(900, 1500),
                delay: Phaser.Math.Between(0, 1000),
                yoyo: true,
                repeat: -1,
                ease: "Sine.easeInOut"
            }))
        }
    }

    // ---------------------------------------------------------------- puffs
    /** A puff of dust behind every running unit and a splash behind every swimming one, in view. */
    private leavePuffs(time: number): void {
        const view = this.scene.cameras.main.worldView
        const margin = 120
        for (const faction of this.scene.gamePhysics.factions) {
            if (!faction) continue
            for (const object of faction.units.getChildren()) {
                if (this.puffs >= MAX_PUFFS) return
                const unit = object as Unit
                const body = unit.body as Phaser.Physics.Arcade.Body | null
                if (!unit.active || !unit.visible || !body || unit.altitudeLevel > 0) continue
                if (unit.x < view.x - margin || unit.x > view.right + margin || unit.y < view.y - margin || unit.y > view.bottom + margin) continue
                if (Math.hypot(body.velocity.x, body.velocity.y) < PUFF_MIN_SPEED) continue
                if (time - (this.lastPuff.get(unit) ?? 0) < PUFF_INTERVAL) continue
                this.lastPuff.set(unit, time)
                // Over water: a swimmer.
                const swimming = this.scene.gameMap.getAltitudeLevelAt(unit.x, unit.y) < 0
                // Behind the unit: against the direction it moves.
                const norm = Math.hypot(body.velocity.x, body.velocity.y)
                const x = body.center.x - body.velocity.x / norm * body.width * 0.35
                const y = body.bottom - 3 - body.velocity.y / norm * body.height * 0.15
                this.puff(swimming ? SPLASH : DUST, swimming ? "map-splash" : "map-dust", x, y, swimming ? 0.32 : 0.55)
            }
        }
    }

    private puff(sheet: typeof DUST, animation: string, x: number, y: number, scale: number): void {
        this.puffs++
        const sprite = this.scene.add.sprite(x, y, sheet.key)
            .setScale(scale).setAlpha(0.9).setDepth(sheet === SPLASH ? DEPTHS.splash : DEPTHS.dust)
        sprite.play(animation)
        sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            this.puffs--
            sprite.destroy()
        })
    }
}
