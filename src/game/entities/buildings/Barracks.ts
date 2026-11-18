import { Scene } from 'phaser';
import { BARRACKS_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { BARRACKS_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';


export class Barracks extends Building {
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
        return BUILDINGS_SPRITESHEETS[this.color].BARRACKS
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
