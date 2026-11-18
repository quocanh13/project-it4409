import { Scene } from 'phaser';
import { ARCHERY_PROPERTIES} from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { ARCHERY_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';


export class Archery extends Building {
    private color: BuildingColor

    constructor(
        scene: Scene, 
        x: number, 
        y: number,
        factionId: number,
        color: BuildingColor
    ) {
        super(scene, x, y, factionId)
        this.color = color
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return BUILDINGS_SPRITESHEETS[this.color].ARCHERY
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
