import Phaser from "phaser";
import { UI_SPRITESHEETS } from "../configs/spritesheets/ui/ui";

export class UILoader {
    static loadSpritesheets(
        scene: Phaser.Scene
    ): void {
        scene.load.image('ui-carved-panel', '/assets/ui/banners/carved_9slides.png')
        scene.load.image('ui-banner-slots', '/assets/ui elements/ui elements/banners/banner_slots.png')
        scene.load.image('ui-wood-table', '/assets/ui elements/ui elements/wood table/woodtable.png')
        scene.load.image('ui-wood-table-slots', '/assets/ui elements/ui elements/wood table/woodtable_slots.png')
        scene.load.image('ui-paper', '/assets/ui elements/ui elements/papers/regularpaper.png')
        scene.load.image('ui-bigbar-base', '/assets/ui elements/ui elements/bars/bigbar_base.png')
        scene.load.image('ui-bigbar-fill', '/assets/ui elements/ui elements/bars/bigbar_fill.png')
        scene.load.image('ui-button-blue', '/assets/ui/buttons/button_blue_9slides.png')
        scene.load.image('ui-button-blue-pressed', '/assets/ui/buttons/button_blue_9slides_pressed.png')
        scene.load.image('ui-button-blue-hover', '/assets/ui/buttons/button_hover_9slides.png')
        scene.load.image('ui-button-red', '/assets/ui/buttons/button_red_9slides.png')
        scene.load.image('ui-button-red-pressed', '/assets/ui/buttons/button_red_9slides_pressed.png')
        scene.load.image('ui-button-disabled', '/assets/ui/buttons/button_disable_9slides.png')
        scene.load.image('ui-ribbon-blue', '/assets/ui/ribbons/ribbon_blue_3slides.png')
        scene.load.image('ui-ribbon-yellow', '/assets/ui/ribbons/ribbon_yellow_3slides.png')
        scene.load.image('ui-icon-wood', '/assets/ui elements/ui elements/icons/icon_02.png')
        scene.load.image('ui-icon-gold', '/assets/ui elements/ui elements/icons/icon_03.png')
        scene.load.image('ui-icon-meat', '/assets/ui elements/ui elements/icons/icon_04.png')
        scene.load.image('ui-icon-sword', '/assets/ui elements/ui elements/icons/icon_05.png')
        scene.load.image('ui-icon-shield', '/assets/ui elements/ui elements/icons/icon_06.png')
        scene.load.image('ui-icon-gear', '/assets/ui elements/ui elements/icons/icon_10.png')
        scene.load.image('ui-icon-info', '/assets/ui elements/ui elements/icons/icon_11.png')

        for (const [_name, spritesheet] of Object.entries(UI_SPRITESHEETS)) {
            scene.load.spritesheet(
                spritesheet.key,
                spritesheet.path,
                {
                    frameWidth: spritesheet.spriteSize.frameWidth,
                    frameHeight: spritesheet.spriteSize.frameHeight
                }
            );
        }
    }
}
