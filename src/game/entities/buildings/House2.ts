import { Scene } from 'phaser';
import { HOUSE2_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { HOUSE2_HP_BAR } from '../../ui/hp_bar/config/buildings';


export class House2 extends Building {
    constructor(
        scene: Scene, 
        x: number, 
        y: number,
        color: BuildingColor
    ) {
        const spritesheet = BUILDINGS_SPRITESHEETS[color].HOUSE2
        super(scene, x, y, spritesheet.key, color);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
    }

    getHeight() {
        return BUILDING_SIZE.HOUSE2.height * BUILDING_SCALE
    }
    getWidth() {
        return BUILDING_SIZE.HOUSE2.width * BUILDING_SCALE
    }
    getMaxHp() {
        return HOUSE2_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return HOUSE2_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return HOUSE2_HP_BAR
    }
    update(): void {
        
    }
    
}
