import { FOG } from "../../configs/game"
import { Scene } from 'phaser';
import { TOWER_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALES, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor, OnRangedBuildingPostion } from '../../types/buildings';
import { Building } from './Building';
import { TOWER_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UnitType } from '../../types/units';
import { RangedBuilding } from './RangedBuilding';


export class Tower extends RangedBuilding {
    protected availablePositions: OnRangedBuildingPostion[];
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
        this.availablePositions = [
            {
                position: 1,
                x: this.x - this.body!.halfWidth/4, 
                y: this.y - this.body!.halfHeight/2,
                depth: this.depth + 1
            },
            {
                position: 2,
                x: this.x + this.body!.halfWidth/4, 
                y: this.y - this.body!.halfHeight/2,
                depth: this.depth + 2
            },
            {
                position: 3,
                x: this.x + this.body!.halfWidth/4, 
                y: this.y - this.body!.halfHeight/4,
                depth: this.depth + 3
            },
            {
                position: 4,
                x: this.x - this.body!.halfWidth/4, 
                y: this.y - this.body!.halfHeight/4,
                depth: this.depth + 4
            }
        ]
    }

    getSightRange(): number {
        return FOG.SIGHT.TOWER
    }
    getDefaultSpritesheet(): SpritesheetConfig {
        return BUILDINGS_SPRITESHEETS[this.color].TOWER
    }
    getHeight() {
        return BUILDING_SIZE.TOWER.height * BUILDING_SCALES.TOWER
    }
    getWidth() {
        return BUILDING_SIZE.TOWER.width * BUILDING_SCALES.TOWER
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
}
