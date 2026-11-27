import { Scene } from 'phaser';
import { BARRACKS_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALES, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { BARRACKS_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UNIT_COLOR, UnitType } from '../../types/units';
import { Warrior } from '../units/soldiers/Warrior';
import { Lancer } from '../units/soldiers/Lancer';
import { randomInt } from '../../utils/random';


export class Barracks extends Building {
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
        return BUILDINGS_SPRITESHEETS[this.color].BARRACKS
    }
    getHeight() {
        return BUILDING_SIZE.BARRACKS.height * BUILDING_SCALES.BARRACKS
    }
    getWidth() {
        return BUILDING_SIZE.BARRACKS.width * BUILDING_SCALES.BARRACKS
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
    spawnUnit(unitType: UnitType): void {
        const colorIndex = randomInt(0, 4)
        if(unitType == "WARRIOR")
            new Warrior(this.scene, this.x, this.y, 0, this.factionId, UNIT_COLOR[colorIndex])
        if(unitType == "LANCER")
            new Lancer(this.scene, this.x, this.y, 0, this.factionId, UNIT_COLOR[colorIndex])
    }
}
