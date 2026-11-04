import { GameObjects, Scene } from 'phaser';
import { UnitLoader } from '../loaders/unit';
import { Warrior } from '../entities/units/Warrior';
import { TerrainLoader } from '../loaders/terrain';
import { BuildingLoader } from '../loaders/building';
import { Pawn } from '../entities/units/Pawn';
import { PawnAction, PawnColor, PAWN_ACTION, PAWN_COLOR } from '../types/units';
import { UNITS_ANIMATIONS } from '../configs/animations/units/unit';
import { PAWN_ANIMATIONS } from '../configs/animations/units/pawn';
import { InputController } from '../controllers/InputController';
import { Monk } from '../entities/units/Monk';

const PREVIEW_COLUMNS = 5
const PREVIEW_HEADER_HEIGHT = 44
const PREVIEW_SCALE = 0.4

export class GameScene extends Scene {
    private warrior!: Warrior
    private inputController!: InputController
    private previewSprites = new Map<PawnAction, GameObjects.Sprite>()
    private previewColor: PawnColor = "BLUE"
    private previewColorText?: GameObjects.Text

    constructor() {
        super('GameScene');
    }

    preload() {
        this.load.on('loaderror', (file: Phaser.Loader.File) => {
            console.error(
                'Failed to load:',
                file.key,
                file.src
            );
        });

        UnitLoader.loadSpritesheets(this)
        BuildingLoader.loadSpritesheets(this)
        TerrainLoader.loadSpritesheets(this)
    }

    create() {
        const textureKeys = this.textures.getTextureKeys()
        console.log("Loaded textures:", textureKeys)
        TerrainLoader.createAnimation(this)
        UnitLoader.createAnimations(this)
        this.inputController = new InputController(this)
        const monk = new Monk(this, 200, 200, "BLACK")
        monk.play(UNITS_ANIMATIONS.MONK.BLACK.HEAL)
    }
}
