import { Scene } from 'phaser';
import { ARCHERY_PROPERTIES} from '../../configs/properties/building';
import { BUILDING_SCALES, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { ARCHERY_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UNIT_COLOR, UnitType } from '../../types/units';
import { Archer } from '../units/soldiers/Archer';
import { randomInt } from '../../utils/random';


export class Archery extends Building {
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
        return BUILDINGS_SPRITESHEETS[this.color].ARCHERY
    }
    getHeight() {
        return BUILDING_SIZE.ARCHERY.height * BUILDING_SCALES.ARCHERY
    }
    getWidth() {
        return BUILDING_SIZE.ARCHERY.width * BUILDING_SCALES.ARCHERY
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
    spawnUnit(unitType: UnitType): void {
        const colorIndex = randomInt(0, 4)
        if(unitType == "ARCHER")
            new Archer(this.scene, this.x, this.y, 0, this.factionId, UNIT_COLOR[colorIndex])
    }
}
