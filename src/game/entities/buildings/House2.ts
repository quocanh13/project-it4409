import { Scene } from 'phaser';
import { HOUSE2_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALES, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { HOUSE2_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UNIT_COLOR, UnitType } from '../../types/units';
import { Pawn } from '../units/soldiers/Pawn';
import { Unit } from '../units/Unit';
import { randomInt } from '../../utils/random';


export class House2 extends Building {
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
        return BUILDINGS_SPRITESHEETS[this.color].HOUSE2
    }
    getHeight() {
        return BUILDING_SIZE.HOUSE2.height * BUILDING_SCALES.HOUSE2
    }
    getWidth() {
        return BUILDING_SIZE.HOUSE2.width * BUILDING_SCALES.HOUSE2
    }
    getMaxHp() {
        return HOUSE2_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return HOUSE2_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return HOUSE2_HP_BAR
    }
    update(): void {
        
    }
    spawnUnit(unitType: UnitType): Unit {
        const colorIndex = randomInt(0, 4)
        let unit: Unit
        if(unitType == "PAWN")
            unit = new Pawn(this.scene, this.x, this.y, 0, this.factionId, UNIT_COLOR[colorIndex])
        else throw new Error("Invalid Unit Type")
        const random = randomInt(-1, 1)
        unit.changeToMoveSate(this.x + this.body!.halfWidth/2*random, this.y + this.body!.halfHeight)
        return unit
    }
}
