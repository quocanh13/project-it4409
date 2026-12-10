import { Scene } from 'phaser';
import { BARRACKS_PROPERTIES } from '../../configs/properties/building';
import { BUILDING_SCALES, BUILDING_SIZE, BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';
import { Building } from './Building';
import { BARRACKS_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UnitType } from '../../types/units';
import { Unit } from '../units/Unit';
import { GameScene } from '../../scenes/GameScene';
import { Warrior } from '../units/soldiers/Warrior';
import { Lancer } from '../units/soldiers/Lancer';
import { Gnome } from '../units/elves/Gnome';
import { Thief } from '../units/elves/Thief';
import { Minotaur } from '../units/elves/Minotaur';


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
        ;(scene as GameScene).gameState.barrackCapacity.max += this.getCapacity()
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
    getCapacity(): number {
        return BARRACKS_PROPERTIES.CAPACITY
    }
    getSpawnableUnitTypes(): readonly UnitType[] {
        return BARRACKS_PROPERTIES.CAN_SPAWN
    }
    getHpBarTopDistanceRatio(): number {
        return BARRACKS_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return BARRACKS_HP_BAR
    }
    update(): void {
        
    }
    spawnUnit(unitType: UnitType): "GOLD" | "MEAT" | "WOOD" | "CAPACITY" | Unit {
        return this.trySpawnUnit(unitType, BARRACKS_PROPERTIES)
    }
    protected createUnit(unitType: UnitType): Unit {
        if(unitType === "WARRIOR") return new Warrior(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "LANCER") return new Lancer(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "GNOME") return new Gnome(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "THIEF") return new Thief(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        if(unitType === "MINOTAUR") return new Minotaur(this.scene, this.x, this.y, this.altitudeLevel, this.factionId)
        throw new Error("Invalid Unit Type")
    }
    protected releaseCapacity(): void {
        const gameState = (this.scene as GameScene).gameState
        gameState.barrackCapacity.max -= this.getCapacity()
        gameState.logGameState()
    }
}
