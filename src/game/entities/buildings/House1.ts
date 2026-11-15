import { Scene } from 'phaser';
import { HOUSE1_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { HOUSE1_HP_BAR } from '../../ui/hp_bar/config/buildings';


export class House1 extends Building {
    constructor(
        scene: Scene, 
        x: number, 
        y: number,
        color: BuildingColor
    ) {
        const spritesheet = BUILDINGS_SPRITESHEETS[color].HOUSE1
        super(scene, x, y, spritesheet.key, color);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
    }

    getHeight() {
        return BUILDING_SIZE.HOUSE1.height * BUILDING_SCALE
    }
    getWidth() {
        return BUILDING_SIZE.HOUSE1.width * BUILDING_SCALE
    }
    getMaxHp() {
        return HOUSE1_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return HOUSE1_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return HOUSE1_HP_BAR
    }
    update(): void {
        
    }
    
}
