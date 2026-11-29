import * as Phaser from "phaser"
import { DEPTH, FOG } from "../configs/game"
import { Building } from "../entities/buildings/Building"
import { Entity } from "../entities/Entity"
import { Projectile } from "../entities/projectiles/Projectile"
import { GamePhysics } from "../scenes/GamePhysics"

const TEXTURE_KEY = "fog-of-war"

/** What one team knows of the map. */
interface Vision {
    /** 1 on the cells one of the team's units or buildings sees right now. */
    visible: Uint8Array,
    /** 1 on the cells the team has seen at some time. */
    explored: Uint8Array,
    /** Buildings of others the team has seen: they stay on the map once discovered. */
    found: WeakSet<Building>
}

/**
 * Fog of war as in Age of Empires: the map starts black; units and buildings reveal what is around them;
 * a place they have left stays known (terrain and buildings found there show, darkened) but the units of
 * others are only seen inside someone's sight. Team mates share everything they see; the screen shows the
 * view of the team of one player.
 */
export class FogOfWar {
    /** The picture laid over the world, one pixel per cell (also drawn on the minimap). */
    readonly canvas: HTMLCanvasElement
    /** The player whose view is shown. */
    player = 1
    enabled = true
    /** Size (px) of the part of the world the picture covers. */
    readonly worldWidth: number
    readonly worldHeight: number
    private readonly width: number
    private readonly height: number
    private readonly visions = new Map<number, Vision>()
    private readonly texture: Phaser.Textures.CanvasTexture
    private readonly image: Phaser.GameObjects.Image
    private readonly pixels: ImageData
    private nextUpdate = 0

    constructor(
        scene: Phaser.Scene,
        private gamePhysics: GamePhysics,
        widthInPixels: number,
        heightInPixels: number,
        private cellSize: number,
        /** The players of each team. A player in none of them is a team of its own. */
        readonly teams: number[][]
    ) {
        this.width = Math.ceil(widthInPixels / cellSize)
        this.height = Math.ceil(heightInPixels / cellSize)
        this.worldWidth = this.width * cellSize
        this.worldHeight = this.height * cellSize
        if (scene.textures.exists(TEXTURE_KEY)) scene.textures.remove(TEXTURE_KEY)
        this.texture = scene.textures.createCanvas(TEXTURE_KEY, this.width, this.height)!
        // Smooth edges when the one-pixel cells are enlarged.
        this.texture.setFilter(Phaser.Textures.FilterMode.LINEAR)
        this.canvas = this.texture.canvas
        this.pixels = this.texture.context.createImageData(this.width, this.height)
        this.pixels.data.forEach((_, i) => { if (i % 4 === 3) this.pixels.data[i] = 255 })
        this.image = scene.add.image(0, 0, TEXTURE_KEY).setOrigin(0, 0).setScale(cellSize).setDepth(DEPTH.FOG)
        this.refresh()
    }

    /** Call every frame; the view is brought up to date a few times a second. */
    update(time: number): void {
        if (time < this.nextUpdate) return
        this.refresh()
        this.nextUpdate = time + FOG.UPDATE_INTERVAL
    }

    setEnabled(enabled: boolean): void {
        this.enabled = enabled
        this.refresh()
    }

    setPlayer(player: number): void {
        this.player = player
        this.refresh()
    }

    /** True if two players are in the same team (or are the same player). */
    isSameTeam(a: number, b: number): boolean {
        return this.teamOf(a) === this.teamOf(b)
    }

    /** True if the shown team sees this point right now (always, without fog). */
    isVisibleAt(x: number, y: number): boolean {
        return !this.enabled || this.getVision(this.player).visible[this.cellAt(x, y)] === 1
    }

    /** True if the entity is drawn for the shown player. */
    canSee(entity: Entity): boolean {
        if (!this.enabled) return true
        if (entity instanceof Building) {
            return this.isSameTeam(entity.factionId, this.player) || this.getVision(this.player).found.has(entity)
        }
        const factionId = (entity as Entity & { factionId?: number }).factionId
        return (factionId !== undefined && this.isSameTeam(factionId, this.player)) || this.isVisibleAt(entity.x, entity.y)
    }

    /** Recomputes what every team sees, then draws the shown view and hides what is not in it. */
    private refresh(): void {
        for (const vision of this.visions.values()) vision.visible.fill(0)
        const factions = this.gamePhysics.factions.filter(Boolean)
        // Faction 0 is the wild animals: nobody looks through their eyes.
        for (const faction of factions) {
            if (faction.factionId === 0) continue
            const vision = this.getVision(faction.factionId)
            for (const object of [...faction.units.getChildren(), ...faction.buildings.getChildren()]) {
                const entity = object as Entity
                if (entity.active) this.reveal(vision, entity.x, entity.y, entity.getSightRange())
            }
        }
        // A building is found as soon as any cell under it is seen.
        for (const faction of factions) {
            for (const object of faction.buildings.getChildren()) {
                const building = object as Building
                for (const vision of this.visions.values())
                    if (!vision.found.has(building) && this.seesBuilding(vision, building)) vision.found.add(building)
            }
        }

        for (const faction of factions) {
            for (const object of [...faction.units.getChildren(), ...faction.buildings.getChildren()]) {
                const entity = object as Entity
                if (entity.active) entity.setSeen(this.canSee(entity))
            }
            for (const object of faction.projectiles.getChildren()) {
                const projectile = object as Projectile
                projectile.setVisible(this.isVisibleAt(projectile.x, projectile.y))
            }
        }
        this.draw()
    }

    private teamOf(player: number): number {
        const team = this.teams.findIndex(players => players.includes(player))
        return team >= 0 ? team : this.teams.length + player
    }

    /** The view shared by the team of a player. */
    private getVision(player: number): Vision {
        const team = this.teamOf(player)
        let vision = this.visions.get(team)
        if (!vision) {
            const size = this.width * this.height
            vision = { visible: new Uint8Array(size), explored: new Uint8Array(size), found: new WeakSet() }
            this.visions.set(team, vision)
        }
        return vision
    }

    /** Marks a circle of radius `range` cells around a point as seen. */
    private reveal(vision: Vision, x: number, y: number, range: number): void {
        const cx = Math.floor(x / this.cellSize)
        const cy = Math.floor(y / this.cellSize)
        for (let row = Math.max(0, cy - range); row <= Math.min(this.height - 1, cy + range); row++) {
            const half = Math.floor(Math.sqrt((range + 0.5) ** 2 - (row - cy) ** 2))
            const from = row * this.width + Math.max(0, cx - half)
            const to = row * this.width + Math.min(this.width - 1, cx + half) + 1
            if (to <= from) continue
            vision.visible.fill(1, from, to)
            vision.explored.fill(1, from, to)
        }
    }

    private seesBuilding(vision: Vision, building: Building): boolean {
        const area = building.getFootprint()
        for (let y = area.top; y <= area.bottom + this.cellSize - 1; y += this.cellSize)
            for (let x = area.left; x <= area.right + this.cellSize - 1; x += this.cellSize)
                if (vision.visible[this.cellAt(Math.min(x, area.right), Math.min(y, area.bottom))]) return true
        return false
    }

    /** Black where never seen, dark where seen before, clear where seen now. */
    private draw(): void {
        const { visible, explored } = this.getVision(this.player)
        const data = this.pixels.data
        let changed = false
        for (let i = 0; i < visible.length; i++) {
            const alpha = !this.enabled || visible[i] ? 0 : explored[i] ? FOG.EXPLORED_ALPHA : 255
            if (data[i * 4 + 3] !== alpha) {
                data[i * 4 + 3] = alpha
                changed = true
            }
        }
        this.image.setVisible(this.enabled)
        if (!changed) return
        this.texture.context.putImageData(this.pixels, 0, 0)
        this.texture.refresh()
    }

    private cellAt(x: number, y: number): number {
        const column = Phaser.Math.Clamp(Math.floor(x / this.cellSize), 0, this.width - 1)
        const row = Phaser.Math.Clamp(Math.floor(y / this.cellSize), 0, this.height - 1)
        return row * this.width + column
    }
}
