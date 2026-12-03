import { Scene } from 'phaser';
import { MONASTERY_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALES, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { MONASTERY_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UnitType } from '../../types/units';
import { Unit } from '../units/Unit';
import { GameScene } from '../../scenes/GameScene';
import { Monk } from '../units/soldiers/Monk';
import { SpellHexShaman } from '../units/elves/SpellHexShaman';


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
        ;(scene as GameScene).gameState.monasteryCapacity.max += this.getCapacity()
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
    getCapacity(): number {
        return MONASTERY_PROPERTIES.CAPACITY
    }
    getSpawnableUnitTypes(): readonly UnitType[] {
        return MONASTERY_PROPERTIES.CAN_SPAWN
    }
    getHpBarTopDistanceRatio(): number {
        return MONASTERY_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return MONASTERY_HP_BAR
    }

    update(): void {
        
    }
    spawnUnit(unitType: UnitType): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit {
        return this.trySpawnUnit(unitType, MONASTERY_PROPERTIES)
    }
    protected createUnit(unitType: UnitType): Unit {
        if(unitType === "MONK") return new Monk(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "SPELL_HEX_SHAMAN") return new SpellHexShaman(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        throw new Error("Invalid Unit Type")
    }
    protected releaseCapacity(): void {
        const gameState = (this.scene as GameScene).gameState
        gameState.monasteryCapacity.max -= this.getCapacity()
        gameState.logGameState()
    }
}
