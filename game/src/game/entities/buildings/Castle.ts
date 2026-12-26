import { Scene } from 'phaser';
import { CASTLE_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALES, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor, OnRangedBuildingPostion } from '../../types/buildings';
import { Building } from './Building';
import { CASTLE_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UnitType } from '../../types/units';
import { RangedBuilding } from './RangedBuilding';
import { Unit } from '../units/Unit';


export class Castle extends RangedBuilding {
    spawnUnit(unitType: UnitType): 'GOLD' | 'MEAT' | 'WOOD' | 'CAPACITY' | Unit {
        return "CAPACITY"
    }
    private color: BuildingColor
    protected availablePositions: OnRangedBuildingPostion[];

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
                x: this.x - this.body!.halfWidth*0.92,
                y: this.y - this.body!.halfHeight*0.37,
                depth: this.depth + 1
            },
            {
                position: 2,
                x: this.x - this.body!.halfWidth*0.7,
                y: this.y - this.body!.halfHeight*0.35,
                depth: this.depth + 1
            },
            {
                position: 3,
                x: this.x - this.body!.halfWidth*0.35,
                y: this.y - this.body!.halfHeight*0.1,
                depth: this.depth + 1
            },
            {
                position: 4,
                x: this.x - this.body!.halfWidth*0,
                y: this.y - this.body!.halfHeight*0.1,
                depth: this.depth + 1
            },
            {
                position: 5,
                x: this.x + this.body!.halfWidth*0.35,
                y: this.y - this.body!.halfHeight*0.1,
                depth: this.depth + 1
            },
            {
                position: 6,
                x: this.x + this.body!.halfWidth*0.7,
                y: this.y - this.body!.halfHeight*0.35,
                depth: this.depth + 1 
            },
            {
                position: 7,
                x: this.x + this.body!.halfWidth*0.92,
                y: this.y - this.body!.halfHeight*0.37,
                depth: this.depth + 1 
            },
            {
                position: 8,
                x: this.x - this.body!.halfWidth*0.8,
                y: this.y - this.body!.halfHeight*0.6,
                depth: this.depth + 2 
            },
            {
                position: 9,
                x: this.x - this.body!.halfWidth*0.6,
                y: this.y - this.body!.halfHeight*0.6,
                depth: this.depth + 2 
            },
            {
                position: 10,
                x: this.x - this.body!.halfWidth*0.35,
                y: this.y - this.body!.halfHeight*0.4,
                depth: this.depth + 2
            },
            {
                position: 11,
                x: this.x - this.body!.halfWidth*0,
                y: this.y - this.body!.halfHeight*0.4,
                depth: this.depth + 2
            },
            {
                position: 12,
                x: this.x + this.body!.halfWidth*0.35,
                y: this.y - this.body!.halfHeight*0.4,
                depth: this.depth + 2
            },
            {
                position: 13,
                x: this.x + this.body!.halfWidth*0.6,
                y: this.y - this.body!.halfHeight*0.6,
                depth: this.depth + 2 
            },
            {
                position: 14,
                x: this.x + this.body!.halfWidth*0.8,
                y: this.y - this.body!.halfHeight*0.6,
                depth: this.depth + 2 
            },
        ]
    }

    protected getConstructionSprite() {
        return "CASTLE" as const
    }
    getDefaultSpritesheet(): SpritesheetConfig {
        return BUILDINGS_SPRITESHEETS[this.color].CASTLE
    }
    getHeight() {
        return BUILDING_SIZE.CASTLE.height * BUILDING_SCALES.CASTLE
    }
    getWidth() {
        return BUILDING_SIZE.CASTLE.width * BUILDING_SCALES.CASTLE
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
