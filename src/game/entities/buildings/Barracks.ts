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
import { Unit } from '../units/Unit';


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
    spawnUnit(unitType: UnitType): Unit {
        const colorIndex = randomInt(0, 4)
        let unit: Unit
        if(unitType == "WARRIOR")
            unit = new Warrior(this.scene, this.x, this.y, 0, this.factionId, UNIT_COLOR[colorIndex])
        else if(unitType == "LANCER")
            unit = new Lancer(this.scene, this.x, this.y, 0, this.factionId, UNIT_COLOR[colorIndex])
        else throw new Error("Invalid Unit Type")
        const random = randomInt(-1, 1)
        unit.changeToMoveSate(this.x + this.body!.halfWidth/2*random, this.y + this.body!.halfHeight)
        return unit
    }
}
