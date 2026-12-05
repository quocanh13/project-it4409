import Phaser from "phaser";
import { BOAT_IDLE_SPRITESHEET } from "../configs/spritesheets/boat";
import { BOAT_IDLE_ANIMATION } from "../configs/animations/boat";

export class BoatLoader {
    static loadSpritesheets(scene: Phaser.Scene){
        scene.load.spritesheet(
            BOAT_IDLE_SPRITESHEET.key,
            BOAT_IDLE_SPRITESHEET.path,
            {
                frameWidth: BOAT_IDLE_SPRITESHEET.spriteSize.frameWidth,
                frameHeight: BOAT_IDLE_SPRITESHEET.spriteSize.frameHeight
            }
        )
    }
    static createAnimation(scene: Phaser.Scene){
        scene.anims.create({
            key: BOAT_IDLE_ANIMATION.key,
            frameRate: BOAT_IDLE_ANIMATION.frameRate,
            repeat: BOAT_IDLE_ANIMATION.repeat,
            frames: scene.anims.generateFrameNumbers(
                BOAT_IDLE_ANIMATION.spritesheetKey,
                BOAT_IDLE_ANIMATION.framesConfigInterval
            )
        })
    }
}
