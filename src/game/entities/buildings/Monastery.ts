import { Scene } from 'phaser';
import { MONASTERY_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALES, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { MONASTERY_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UNIT_COLOR, UnitType } from '../../types/units';
import { Monk } from '../units/soldiers/Monk';
import { Unit } from '../units/Unit';
import { randomInt } from '../../utils/random';


export class Monastery extends Building {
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
        return BUILDINGS_SPRITESHEETS[this.color].MONASTERY
    }
    getHeight() {
        return BUILDING_SIZE.MONASTERY.height * BUILDING_SCALES.MONASTERY
    }
    getWidth() {
        return BUILDING_SIZE.MONASTERY.width * BUILDING_SCALES.MONASTERY
    }
    getMaxHp() {
        return MONASTERY_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return MONASTERY_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return MONASTERY_HP_BAR
    }

    update(): void {
        
    }
    spawnUnit(unitType: UnitType): Unit {
        const colorIndex = randomInt(0, 4)
        let unit: Unit
        if(unitType == "MONK")
            unit = new Monk(this.scene, this.x, this.y, 0, this.factionId, UNIT_COLOR[colorIndex])
        else throw new Error("Invalid Unit Type")
        const random = randomInt(-1, 1)
        unit.changeToMoveSate(this.x + this.body!.halfWidth/2*random, this.y + this.body!.halfHeight)
        return unit
    }
}
