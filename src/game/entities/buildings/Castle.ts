import { Scene } from 'phaser';
import { CASTLE_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { CASTLE_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UnitType } from '../../types/units';


export class Castle extends Building {
    private color: BuildingColor
    constructor(
        scene: Scene, 
        x: number, 
        y: number,
        altitudeLevel: number,
        factionId: number,
        color: BuildingColor
    ) {
        super(scene, x, y, altitudeLevel, factionId)
        this.color = color
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return BUILDINGS_SPRITESHEETS[this.color].CASTLE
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
    spawnUnit(_unitType: UnitType): void {
        
    }
}
