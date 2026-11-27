import * as Phaser from "phaser";
import { FRAMERATE_RATIO, SCALE } from "../configs/game";
import { HIGHLANDS_MAP, MAP_DEPTH, MAP_OBJECT_LAYERS, MAPS_BASE_URL, isHarvestableMapResource } from "../configs/maps";
import { WATER_BACKGROUND_SPRITESHEET } from "../configs/spritesheets/terrains/water_foam";
import { GameMap } from "../terrains/GameMap";
import { MapConfig, MapLogicData } from "../types/maps";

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
    static load(scene: Phaser.Scene, config: MapConfig = HIGHLANDS_MAP): void {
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

    /** Draws the map and returns its grid data. Call it in create(), after load() in preload(). */
    static create(scene: Phaser.Scene, config: MapConfig = HIGHLANDS_MAP, drawHarvestableResources = true): GameMap {
        const logic: MapLogicData = scene.cache.json.get(config.logicKey)
        const gameMap = new GameMap(logic, SCALE)
        const tilemap = scene.make.tilemap({ key: config.key })

        this.createWater(scene, gameMap)
        this.createLayers(scene, config, tilemap)
        this.createSortedObjects(scene, config, tilemap, gameMap, drawHarvestableResources)
        for (const name of MAP_OBJECT_LAYERS.SKY)
            this.createObjects(scene, config, tilemap, name, () => MAP_DEPTH.CLOUDS)

        return gameMap
    }

    private static createWater(scene: Phaser.Scene, gameMap: GameMap): void {
        scene.add.tileSprite(
            0,
            0,
            gameMap.widthInPixels,
            gameMap.heightInPixels,
            WATER_BACKGROUND_SPRITESHEET.key
        ).setOrigin(0, 0).setDepth(MAP_DEPTH.WATER)
    }

    /** Tile layers and the flat object layers, bottom to top in the order of the map file. */
    private static createLayers(
        scene: Phaser.Scene,
        config: MapConfig,
        tilemap: Phaser.Tilemaps.Tilemap
    ): void {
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
            } else if (MAP_OBJECT_LAYERS.FLAT.includes(name)) {
                const layerDepth = depth++
                this.createObjects(scene, config, tilemap, name, () => layerDepth)
            }
        }
    }

    /** Land objects: the lower an object stands on the screen, the later it is drawn. */
    private static createSortedObjects(
        scene: Phaser.Scene,
        config: MapConfig,
        tilemap: Phaser.Tilemaps.Tilemap,
        gameMap: GameMap,
        drawHarvestableResources: boolean
    ): void {
        const range = MAP_DEPTH.OBJECTS_MAX - MAP_DEPTH.OBJECTS_MIN
        for (const name of MAP_OBJECT_LAYERS.SORTED) {
            this.createObjects(
                scene,
                config,
                tilemap,
                name,
                worldY => MAP_DEPTH.OBJECTS_MIN + range * (worldY / gameMap.heightInPixels),
                drawHarvestableResources || name !== 'resources'
            )
        }
    }

    /** Creates one sprite per tile object of an object layer. */
    private static createObjects(
        scene: Phaser.Scene,
        config: MapConfig,
        tilemap: Phaser.Tilemaps.Tilemap,
        layerName: string,
        getDepth: (worldY: number) => number,
        drawHarvestableResources = true
    ): Phaser.GameObjects.Sprite[] {
        const sprites: Phaser.GameObjects.Sprite[] = []
        const layer = tilemap.getObjectLayer(layerName)
        if (!layer) return sprites

        for (const object of layer.objects) {
            if (!drawHarvestableResources && isHarvestableMapResource(object.name)) continue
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
