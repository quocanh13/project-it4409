import * as Phaser from "phaser"
import { CONSTRUCTION_SPRITES, ConstructionSprite } from "../../configs/spritesheets/buildings"
import { SpritesheetConfig } from "../../types/configs"
import { getOpaqueBounds } from "../opaqueBounds"

/** The construction's width, as a share of the finished building's: its walls, without the roof that hangs over. */
const WIDTH_SHARE = 0.87

/**
 * The texture of a building that is being built: the construction sprite drawn in a frame as large as the building's
 * own, as wide as it (WIDTH_SHARE) and with its foot in the same place. The sprite of the building only changes its
 * picture that way: its size, body and place, which the match depends on, stay those of the finished one.
 * Made once per kind of building.
 */
export function getConstructionTexture(scene: Phaser.Scene, building: SpritesheetConfig, kind: ConstructionSprite): string {
    const key = `${building.key}-construction`
    if (scene.textures.exists(key)) return key

    const source = CONSTRUCTION_SPRITES[kind].key
    const image = scene.textures.getFrame(source, "__BASE").source.image as CanvasImageSource
    const art = getOpaqueBounds(scene, source, "__BASE")
    const finished = getOpaqueBounds(scene, building.key, 0)
    const { frameWidth, frameHeight } = building.spriteSize
    const texture = scene.textures.createCanvas(key, frameWidth, frameHeight)
    if (!texture) return source

    const scale = WIDTH_SHARE * (finished.right - finished.left) / (art.right - art.left)
    const context = texture.getContext()
    context.imageSmoothingQuality = "high"
    context.translate((finished.left + finished.right) / 2, finished.bottom)
    context.scale(scale, scale)
    context.drawImage(image, -(art.left + art.right) / 2, -art.bottom)
    texture.refresh()
    return key
}
