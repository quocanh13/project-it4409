import { Scene } from 'phaser';
import { HOUSE3_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALES, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { HOUSE3_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UnitType } from '../../types/units';
import { Unit } from '../units/Unit';
import { GameScene } from '../../scenes/GameScene';
import { Pawn } from '../units/soldiers/Pawn';


export class House3 extends Building {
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
        return BUILDINGS_SPRITESHEETS[this.color].HOUSE3
    }
    getHeight() {
        return BUILDING_SIZE.HOUSE3.height * BUILDING_SCALES.HOUSE3
    }
    getWidth() {
        return BUILDING_SIZE.HOUSE3.width * BUILDING_SCALES.HOUSE3
    }
    getMaxHp() {
        return HOUSE3_PROPERTIES.MAX_HP
    }
    getCapacity(): number {
        return HOUSE3_PROPERTIES.CAPACITY
    }
    getSpawnableUnitTypes(): readonly UnitType[] {
        return HOUSE3_PROPERTIES.CAN_SPAWN
    }
    getHpBarTopDistanceRatio(): number {
        return HOUSE3_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return HOUSE3_HP_BAR
    }
    update(): void {
        
    }
    spawnUnit(unitType: UnitType): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit {
        return this.trySpawnUnit(unitType, HOUSE3_PROPERTIES)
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
