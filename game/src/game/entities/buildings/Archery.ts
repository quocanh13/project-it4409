import { Scene } from 'phaser';
import { ARCHERY_PROPERTIES} from '../../configs/properties/building';
import { BUILDING_SCALES, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { ARCHERY_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UnitType } from '../../types/units';
import { Unit } from '../units/Unit';
import { GameScene } from '../../scenes/GameScene';
import { Archer } from '../units/soldiers/Archer';
import { Gnoll } from '../units/elves/Gnoll';
import { ProjectileHexShaman } from '../units/elves/ProjectileHexShaman';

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
        const gameScene = this.scene as GameScene
        gameScene.gameState.archeryCapacity.max += ARCHERY_PROPERTIES.CAPACITY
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
    getCapacity(): number {
        return ARCHERY_PROPERTIES.CAPACITY
    }
    getSpawnableUnitTypes(): readonly UnitType[] {
        return ARCHERY_PROPERTIES.CAN_SPAWN
    }
    getHpBarTopDistanceRatio(): number {
        return ARCHERY_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return ARCHERY_HP_BAR
    }
    update(): void {
        
    }
    spawnUnit(unitType: UnitType): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit {
        return this.trySpawnUnit(unitType, ARCHERY_PROPERTIES)
    }
    protected createUnit(unitType: UnitType): Unit {
        if(unitType === "ARCHER") return new Archer(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "GNOLL") return new Gnoll(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "PROJECTILE_HEX_SHAMAN") return new ProjectileHexShaman(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        throw new Error("Invalid Unit Type")
    }
    protected releaseCapacity(): void {
        const gameState = (this.scene as GameScene).gameState
        gameState.archeryCapacity.max -= this.getCapacity()
        gameState.logGameState()
    }
}
