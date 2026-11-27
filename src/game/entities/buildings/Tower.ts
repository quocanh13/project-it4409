import { Scene } from 'phaser';
import { TOWER_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALE, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { TOWER_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UnitType } from '../../types/units';


export class Tower extends Building {
    private color: BuildingColor
    private availablePositions = [1, 2, 3]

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
        return BUILDINGS_SPRITESHEETS[this.color].TOWER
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
    getHpBarTopDistanceRatio(): number {
        return TOWER_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return TOWER_HP_BAR
    }

    update(): void {
        
    }
    spawnUnit(_unitType: UnitType): void {
        
    }
    canGetOnTower(): boolean{
        return this.availablePositions.length == 0
    }
    getOnTower(): number {
        if(this.availablePositions.length == 0) return 0
        const position = this.availablePositions[this.availablePositions.length - 1]
        this.availablePositions = this.availablePositions.slice(0, -1)
        return position
    }
    returnPosition(position: number){
        this.availablePositions.push(position)
    }
}
