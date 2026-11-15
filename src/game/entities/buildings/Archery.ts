import { Scene } from 'phaser';
import { ARCHERY_PROPERTIES} from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { ARCHERY_HP_BAR } from '../../ui/hp_bar/config/buildings';


export class Archery extends Building {
    constructor(
        scene: Scene, 
        x: number, 
        y: number,
        color: BuildingColor
    ) {
        const spritesheet = BUILDINGS_SPRITESHEETS[color].ARCHERY
        super(scene, x, y, spritesheet.key, color);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
    }

    getHeight() {
        return BUILDING_SIZE.ARCHERY.height * BUILDING_SCALE
    }
    getWidth() {
        return BUILDING_SIZE.ARCHERY.width * BUILDING_SCALE
    }
    getMaxHp() {
        return ARCHERY_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return ARCHERY_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return ARCHERY_HP_BAR
    }

    update(): void {
        
    }
    
}
