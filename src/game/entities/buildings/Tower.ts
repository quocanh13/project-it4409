import { Scene } from 'phaser';
import { TOWER_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';


export class Tower extends Building {
    constructor(
        scene: Scene, 
        x: number, 
        y: number,
        color: BuildingColor
    ) {
        const spritesheet = BUILDINGS_SPRITESHEETS[color].TOWER
        super(scene, x, y, spritesheet.key, color);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
    }

    getHeight() {
        return BUILDING_SIZE.TOWER.height * BUILDING_SCALE
    }
    getWidth() {
        return BUILDING_SIZE.TOWER.width * BUILDING_SCALE
    }
    getMaxHp() {
        return TOWER_PROPERTIES.MAX_HP
    }

    update(): void {
        
    }
    
}
