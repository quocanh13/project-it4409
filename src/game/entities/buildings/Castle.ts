import { Scene } from 'phaser';
import { CASTLE_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { CASTLE_HP_BAR } from '../../ui/hp_bar/config/buildings';


export class Castle extends Building {
    constructor(
        scene: Scene, 
        x: number, 
        y: number,
        color: BuildingColor
    ) {
        const spritesheet = BUILDINGS_SPRITESHEETS[color].CASTLE
        super(scene, x, y, spritesheet.key, color);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
    }

    getHeight() {
        return BUILDING_SIZE.CASTLE.height * BUILDING_SCALE
    }
    getWidth() {
        return BUILDING_SIZE.CASTLE.width * BUILDING_SCALE
    }
    getMaxHp() {
        return CASTLE_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return CASTLE_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return CASTLE_HP_BAR
    }

    update(): void {
        
    }
    
}
