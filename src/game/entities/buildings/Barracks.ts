import { Scene } from 'phaser';
import { BARRACKS_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { BARRACKS_HP_BAR } from '../../ui/hp_bar/config/buildings';


export class Barracks extends Building {
    constructor(
        scene: Scene, 
        x: number, 
        y: number,
        color: BuildingColor
    ) {
        const spritesheet = BUILDINGS_SPRITESHEETS[color].BARRACKS
        super(scene, x, y, spritesheet.key, color);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
    }

    getHeight() {
        return BUILDING_SIZE.BARRACKS.height * BUILDING_SCALE
    }
    getWidth() {
        return BUILDING_SIZE.BARRACKS.width * BUILDING_SCALE
    }
    getMaxHp() {
        return BARRACKS_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return BARRACKS_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return BARRACKS_HP_BAR
    }
    update(): void {
        
    }
    
}
