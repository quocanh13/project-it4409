import * as Phaser from "phaser";
import { FRAMERATE_RATIO, SCALE } from "../configs/game";
import { MAP_DEPTH, MAP_OBJECT_LAYERS, MAPS_BASE_URL } from "../configs/maps";
import { WATER_BACKGROUND_SPRITESHEET } from "../configs/spritesheets/terrains/water_foam";
import { MapConfig } from "../types/maps";
import { SpriteCuller } from "./SpriteCuller";

/** Size of the world of a map, in pixels. */
export interface MapSize {
    widthInPixels: number,
    heightInPixels: number
}

/** A tileset entry of a Tiled JSON map. */
interface TiledTileset {
    name: string,
    image: string,
    tilewidth: number,
    tileheight: number
}

const OBJECT_ANIMATION_FRAMERATE = 8 * FRAMERATE_RATIO

export class MapLoader {
    /** Texture key of a tileset image of a map. */
    static getTextureKey(config: MapConfig, tilesetName: string): string {
        return `${config.key}:${tilesetName}`
    }

    /**
     * Loads the map, its pathfinding data and every tileset image the map uses.
     * The tileset list is read from the map file itself, so nothing has to change here when
     * tools/mapgen adds a new terrain colour or a new object type.
     */
    static load(scene: Phaser.Scene, config: MapConfig): void {
        scene.load.tilemapTiledJSON(config.key, config.path)
        scene.load.json(config.logicKey, config.logicPath)

        scene.load.once(`filecomplete-tilemapJSON-${config.key}`, () => {
            const tilesets: TiledTileset[] = scene.cache.tilemap.get(config.key).data.tilesets
            for (const tileset of tilesets) {
                scene.load.spritesheet(
                    this.getTextureKey(config, tileset.name),
                    new URL(tileset.image, new URL(MAPS_BASE_URL, window.location.origin)).pathname,
                    {
                        frameWidth: tileset.tilewidth,
                        frameHeight: tileset.tileheight
                    }
                )
            }
        })
    }

    /** Draws the map and returns its clouds (they drift, see MapEffects) and its other scenery sprites.
     * Call in create(). */
    static create(
        scene: Phaser.Scene,
        config: MapConfig,
        size: MapSize
    ): { clouds: Phaser.GameObjects.Sprite[], scenery: Phaser.GameObjects.Sprite[] } {
        // insertNull: no tile object for the empty cells, which are most of the hill layers.
        const tilemap = scene.make.tilemap({ key: config.key, insertNull: true } as Phaser.Types.Tilemaps.TilemapConfig)

        this.createWater(scene, size)
        const scenery = [
            ...this.createLayers(scene, config, tilemap),
            ...this.createSortedObjects(scene, config, tilemap, size)
        ]
        // Clouds move all the time: they are always shown.
        const clouds = MAP_OBJECT_LAYERS.SKY.flatMap(name =>
            this.createObjects(scene, config, tilemap, name, () => MAP_DEPTH.CLOUDS))
        new SpriteCuller(scene, scenery)
        return { clouds, scenery }
    }

    private static createWater(scene: Phaser.Scene, size: MapSize): void {
        scene.add.tileSprite(
            0,
            0,
            size.widthInPixels,
            size.heightInPixels,
            WATER_BACKGROUND_SPRITESHEET.key
        ).setOrigin(0, 0).setDepth(MAP_DEPTH.WATER)
    }

    /** Tile layers and the flat object layers, bottom to top in the order of the map file. */
    private static createLayers(
        scene: Phaser.Scene,
        config: MapConfig,
        tilemap: Phaser.Tilemaps.Tilemap
    ): Phaser.GameObjects.Sprite[] {
        const sprites: Phaser.GameObjects.Sprite[] = []
        const terrainTilesets: Phaser.Tilemaps.Tileset[] = []
        for (const tileset of tilemap.tilesets) {
            if (!tileset.name.startsWith(config.terrainTilesetPrefix)) continue
            const added = tilemap.addTilesetImage(tileset.name, this.getTextureKey(config, tileset.name))
            if (added) terrainTilesets.push(added)
        }

        // The raw map lists tile layers and object layers together, in drawing order.
        const layerNames: string[] = scene.cache.tilemap.get(config.key).data.layers
            .map((layer: { name: string }) => layer.name)
        let depth = MAP_DEPTH.FIRST_LAYER
        for (const name of layerNames) {
            if (tilemap.getLayerIndex(name) !== null) {
                tilemap.createLayer(name, terrainTilesets, 0, 0)
                    ?.setScale(SCALE)
                    .setDepth(depth++)
            } else if (MAP_OBJECT_LAYERS.FLAT.includes(name) || name.endsWith(MAP_OBJECT_LAYERS.SHADOW_SUFFIX)) {
                const layerDepth = depth++
                sprites.push(...this.createObjects(scene, config, tilemap, name, () => layerDepth))
            }
        }
        return sprites
    }

    /** Land objects: the lower an object stands on the screen, the later it is drawn. */
    private static createSortedObjects(
        scene: Phaser.Scene,
        config: MapConfig,
        tilemap: Phaser.Tilemaps.Tilemap,
        size: MapSize
    ): Phaser.GameObjects.Sprite[] {
        const range = MAP_DEPTH.OBJECTS_MAX - MAP_DEPTH.OBJECTS_MIN
        return MAP_OBJECT_LAYERS.SORTED.flatMap(name => this.createObjects(
            scene,
            config,
            tilemap,
            name,
            worldY => MAP_DEPTH.OBJECTS_MIN + range * (worldY / size.heightInPixels)
        ))
    }

    /** Creates one sprite per tile object of an object layer. */
    private static createObjects(
        scene: Phaser.Scene,
        config: MapConfig,
        tilemap: Phaser.Tilemaps.Tilemap,
        layerName: string,
        getDepth: (worldY: number) => number
    ): Phaser.GameObjects.Sprite[] {
        const sprites: Phaser.GameObjects.Sprite[] = []
        const layer = tilemap.getObjectLayer(layerName)
        if (!layer) return sprites

        for (const object of layer.objects) {
            if (object.gid === undefined) continue
            const tileset = this.findTileset(tilemap, object.gid)
            if (!tileset) continue

            // Tiled anchors a tile object at its bottom-left corner.
            const worldX = (object.x ?? 0) * SCALE
            const worldY = (object.y ?? 0) * SCALE
            const texture = this.getTextureKey(config, tileset.name)
            const sprite = scene.add.sprite(worldX, worldY, texture, object.gid - tileset.firstgid)
                .setOrigin(0, 1)
                .setScale(SCALE)
                .setDepth(getDepth(worldY))
            this.playIdle(scene, sprite, texture)
            sprites.push(sprite)
        }
        return sprites
    }

    private static findTileset(
        tilemap: Phaser.Tilemaps.Tilemap,
        gid: number
    ): Phaser.Tilemaps.Tileset | undefined {
        return tilemap.tilesets.find(
            tileset => gid >= tileset.firstgid && gid < tileset.firstgid + tileset.total
        )
    }

    /** Sheets with several frames (trees, bushes, sheep, water rocks, ducks) loop as an idle animation. */
    private static playIdle(
        scene: Phaser.Scene,
        sprite: Phaser.GameObjects.Sprite,
        texture: string
    ): void {
        // frameTotal also counts the "__BASE" frame of the whole image.
        const frameCount = scene.textures.get(texture).frameTotal - 1
        if (frameCount < 2) return

        const key = `${texture}:idle`
        if (!scene.anims.exists(key)) {
            scene.anims.create({
                key,
                frames: scene.anims.generateFrameNumbers(texture, { start: 0, end: frameCount - 1 }),
                frameRate: OBJECT_ANIMATION_FRAMERATE,
                repeat: -1
            })
        }
        // Different start frames, so neighbouring objects do not move in step.
        sprite.play({ key, startFrame: Phaser.Math.Between(0, frameCount - 1) })
    }
}
