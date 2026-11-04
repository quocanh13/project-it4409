import { Scene } from "phaser";
import { CreateWaterFoamConfig } from "../types/terrains";
import { WATER_FOAM_SPRITESHEET, WATER_BACKGROUND_SPRITESHEET } from "../configs/spritesheets/terrains/water_foam";
import { WATER_FOAM_ANIMATIONS } from "../configs/animations/terrains/water_foam";

export class WaterFoam {
    static getSize(){
        const size = WATER_FOAM_SPRITESHEET.size.width * WATER_FOAM_SPRITESHEET.scale
        return size
    }

    static create(
        scene: Scene,
        config: CreateWaterFoamConfig
    ) {
        if(config.hasMiddle)
            this.createMiddle(scene, config)
        this.createBorder(scene, config)
    }

    static createBorder(
        scene: Scene,
        config: CreateWaterFoamConfig
    ) {
        let { width, height, x, y } = config
        const size = this.getSize()
        const texture = WATER_FOAM_SPRITESHEET.key
        const scale = WATER_FOAM_SPRITESHEET.scale

        // TOP and BOTTOM
        for (let i = 0; i < width; i++) {
            scene.add.sprite(x + i * size, y - size, texture)
            .setScale(scale).setOrigin(0, 0)
            .play(WATER_FOAM_ANIMATIONS.TOP.key)

            scene.add.sprite(x + i * size, y + height * size, texture)
            .setScale(scale).setOrigin(0, 0)
            .play(WATER_FOAM_ANIMATIONS.BOTTOM.key)
        }

        // LEFT and RIGHT
        for (let i = 0; i < height; i++) {
            scene.add.sprite(x - size, y + i * size, texture)
            .setScale(scale).setOrigin(0, 0)
            .play(WATER_FOAM_ANIMATIONS.LEFT.key)

            scene.add.sprite(x + width * size, y + i * size, texture)
            .setScale(scale).setOrigin(0, 0)
            .play(WATER_FOAM_ANIMATIONS.RIGHT.key)
        }
    }

    static createMiddle(
        scene: Scene,
        config: CreateWaterFoamConfig
    ){
        let { width, height, x, y } = config
        const size = this.getSize()
        const scale = WATER_FOAM_SPRITESHEET.scale

        for(let i = 0; i < height; i++){
            for(let j = 0; j < width; j++){
                scene.add.sprite(x + j*size, y + i*size, WATER_FOAM_SPRITESHEET.key)
                .setScale(scale).setOrigin(0, 0)
                .play(WATER_FOAM_ANIMATIONS.MIDDLE.key)
            }
        }
    }

    static createBackground(
        scene: Scene,
        config: CreateWaterFoamConfig
    ){
        let { width, height, x, y } = config
        const scale = WATER_BACKGROUND_SPRITESHEET.scale
        const size = scale * WATER_BACKGROUND_SPRITESHEET.size.height
        for(let i = 0; i < height; i++){
            for(let j = 0; j < width; j++){
                scene.add.sprite(x + j*size, y + i*size, WATER_BACKGROUND_SPRITESHEET.key)
                .setScale(scale).setOrigin(0, 0)
            }
        }
    }
}