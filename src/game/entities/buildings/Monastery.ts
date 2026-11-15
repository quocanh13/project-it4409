import { Scene } from 'phaser';
import { MONASTERY_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { MONASTERY_HP_BAR } from '../../ui/hp_bar/config/buildings';


export class Monastery extends Building {
    constructor(
        scene: Scene, 
        x: number, 
        y: number,
        color: BuildingColor
    ) {
        const spritesheet = BUILDINGS_SPRITESHEETS[color].MONASTERY
        super(scene, x, y, spritesheet.key, color);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
    }

    getHeight() {
        return BUILDING_SIZE.MONASTERY.height * BUILDING_SCALE
    }
    getWidth() {
        return BUILDING_SIZE.MONASTERY.width * BUILDING_SCALE
    }
    getMaxHp() {
        return MONASTERY_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return MONASTERY_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return MONASTERY_HP_BAR
    }

    update(): void {
        
    }
    
}
