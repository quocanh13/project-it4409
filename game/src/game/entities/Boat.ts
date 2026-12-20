import * as Phaser from "phaser";
import { BOAT_IDLE_SPRITESHEET } from "../configs/spritesheets/boat";
import { BOAT_IDLE_ANIMATION } from "../configs/animations/boat";
import { BOAT_PROPERTIES } from "../configs/properties/units";
import { CALL_FOR_HELP_DELAY, LANDING_RANGE } from "../configs/game";
import { OnBoatPostion } from "../types/boat";
import type { SpritesheetConfig } from "../types/configs";
import type { GameScene } from "../scenes/GameScene";
import type { CombatEntity } from "./CombatEntity";
import type { Entity } from "./Entity";
import { Unit } from "./units/Unit";

/** Where units stand on a boat, as shares of its width and height from its centre. */
const PLACES_X = [-0.25, -0.15, 0, 0.15, 0.3]
const PLACES_Y = [-0.125, 0.125]
/** Distance (px) between the units that a boat puts ashore. */
const LANDING_SPACING = 40

/**
 * A boat sails on water only, carries up to ten units and does not fight. Units that are sent to it walk to the
 * shore and get on (BoardState); a boat that is sent to a point on land sails to the shore nearest to it and sends
 * its units on from there. When it is sunk, those aboard are saved if the shore is near.
 */
export class Boat extends Unit{
    protected hp: number = BOAT_PROPERTIES.MAX_HP
    formationTier = BOAT_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "BOAT" as const }
    private availablePositions: OnBoatPostion[] = PLACES_Y.flatMap((shareY, row) => PLACES_X.map((shareX, column) => ({
        position: row * PLACES_X.length + column,
        x: this.getWidth() * shareX,
        y: this.getHeight() * shareY
    })))
    private unitsOnBoat: Unit[] = []

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number
    ){
        super(scene, x, y, altitudeLevel, factionId);
        this.init()
    }

    getMovementLayer(){ return "water" as const }
    getDefaultSpritesheet(): SpritesheetConfig {
        return BOAT_IDLE_SPRITESHEET
    }
    getMaxHp(): number {
        return BOAT_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return BOAT_IDLE_SPRITESHEET.size.height * BOAT_IDLE_SPRITESHEET.scale
    }
    getWidth(): number {
        return BOAT_IDLE_SPRITESHEET.size.width * BOAT_IDLE_SPRITESHEET.scale
    }
    getSpeed(): number {
        return BOAT_PROPERTIES.SPEED
    }
    getDamage(): number {
        return BOAT_PROPERTIES.DAMAGE
    }
    getUseAbilityRange(): number {
        return BOAT_PROPERTIES.ATTACK_RANGE
    }
    getUseAbilityDelay(): number {
        return BOAT_PROPERTIES.ATTACK_DELAY
    }
    playIdle(){
        this.play(BOAT_IDLE_ANIMATION.key, true)
    }
    playMove(){
        this.playIdle()
    }
    playUseAbility(){}

    // ---------------------------------------------------------------- it does not fight
    isTargetInRange(): boolean {
        return false
    }
    canCounter(): boolean {
        return false
    }
    canHelp(_ally: CombatEntity, _enemy: Unit): boolean {
        return false
    }
    protected isGuard(): boolean {
        return false
    }
    changeToApproachingTarget(): void {}
    changeToUseAbilityState(): void {}
    public onClick(_target: Entity): void {}

    takeDamage(attacker: Unit): boolean {
        this.hp -= attacker.getDamage()
        this.updateHpBar()
        if(this.canCallForHelp){
            this.canCallForHelp = false
            this.scene.time.delayedCall(CALL_FOR_HELP_DELAY, () => this.canCallForHelp = true)
            this.callForHelp(this, attacker)
        }
        if(this.hp > 0) return false
        this.destroy()
        return true
    }

    // ---------------------------------------------------------------- the units aboard
    hasRoom(): boolean {
        return this.availablePositions.length > 0
    }
    getPassengers(): readonly Unit[] {
        return this.unitsOnBoat
    }
    /** Takes a unit aboard, if there is room: its place, from the centre of the boat. */
    getOnBoat(unit: Unit): OnBoatPostion | undefined {
        const position = this.availablePositions.pop()
        if(position) this.unitsOnBoat.push(unit)
        return position
    }
    removeUnit(unit: Unit, position: OnBoatPostion): void {
        this.unitsOnBoat = this.unitsOnBoat.filter(occupant => occupant !== unit)
        this.availablePositions.push(position)
    }

    /** Puts a unit on the ground nearest to the boat that it can stand on; false when there is none near. */
    private putAshore(unit: Unit): boolean {
        const layer = unit.getMovementLayer()
        const place = layer && (this.scene as GameScene).gameMap.nearestStand(this.x, this.y, layer, LANDING_RANGE)
        if(!place) return false
        unit.changeToIdleState()
        unit.setPosition(place.x, place.y)
        return true
    }
    /** Puts everybody ashore who can stand near, and sends them on to (x, y). */
    private unload(x: number, y: number){
        const landed = [...this.unitsOnBoat].filter(unit => this.putAshore(unit))
        const map = (this.scene as GameScene).gameMap
        for(const layer of new Set(landed.map(unit => unit.getMovementLayer()))){
            const group = landed.filter(unit => unit.getMovementLayer() === layer)
            const places = map.formationAround(x, y, group.length, LANDING_SPACING, layer)
            group.forEach((unit, i) => unit.orderMove(places[i].x, places[i].y))
        }
    }

    /** A point on land: the units aboard go ashore where the boat comes nearest to it. */
    orderMove(x: number, y: number): void {
        const isLand = !(this.scene as GameScene).gameMap.isWater(x, y)
        this.changeToMoveSate(x, y, () => {
            this.changeToIdleState()
            if(isLand) this.unload(x, y)
        })
    }

    destroy(fromScene?: boolean): void {
        if(this.scene && !fromScene)
            for(const unit of [...this.unitsOnBoat]) if(!this.putAshore(unit)) unit.destroy()
        super.destroy(fromScene)
    }
}
