import { Scene } from 'phaser';
import { HOUSE1_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { HOUSE1_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';


export class House1 extends Building {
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
        return BUILDINGS_SPRITESHEETS[this.color].HOUSE1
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
