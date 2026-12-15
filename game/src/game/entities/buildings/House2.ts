import { Scene } from 'phaser';
import { HOUSE2_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALES, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { HOUSE2_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UnitType } from '../../types/units';
import { Unit } from '../units/Unit';
import { GameScene } from '../../scenes/GameScene';
import { Pawn } from '../units/soldiers/Pawn';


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
        ;(scene as GameScene).gameState.houseCapacity.max += this.getCapacity()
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
    getCapacity(): number {
        return HOUSE2_PROPERTIES.CAPACITY
    }
    getSpawnableUnitTypes(): readonly UnitType[] {
        return HOUSE2_PROPERTIES.CAN_SPAWN
    }
    getHpBarTopDistanceRatio(): number {
        return HOUSE2_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return HOUSE2_HP_BAR
    }
    update(): void {
        
    }
    spawnUnit(unitType: UnitType): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit {
        return this.trySpawnUnit(unitType, HOUSE2_PROPERTIES)
    }
    protected createUnit(unitType: UnitType): Unit {
        if(unitType !== "PAWN") throw new Error("Invalid Unit Type")
        return new Pawn(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
    }
    protected releaseCapacity(): void {
        const gameState = (this.scene as GameScene).gameState
        gameState.houseCapacity.max -= this.getCapacity()
        gameState.logGameState()
    }
}
