import * as Phaser from 'phaser';
import { PawnColor } from '../../../types/units';
import { PAWN_ANIMATIONS } from '../../../configs/animations/units/pawn';
import { PAWN_SPRITESHEETS, PAWN_BASE_SPRITESHEET } from '../../../configs/spritesheets/units/soldiers/pawn';
import { PAWN_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit, PLACE_OFF_CENTRE } from '../MeleeUnit';
import { Entity } from '../../Entity';
import { Resource } from '../../resources/Resource';
import { PAWN_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { PawnApproachingTargetState, PawnCarryingResourceState, PawnUseAbilityState } from '../states/PawnState';
import { IdleState } from '../states/UnitState';
import { SAFE_DISTANCE } from '../../../configs/game';
import { GameScene } from '../../../scenes/GameScene';
import { Gold } from '../../resources/Gold';
import { Tree } from '../../resources/Tree';
import { Sheep } from '../../resources/Sheep';
import { Pig } from '../../resources/Pig';
import { Unit } from '../Unit';
import { CombatEntity } from '../../CombatEntity';
import { randomInt } from '../../../utils/random';

/** How long (ms) a pawn that fled stays at its castle before it goes back to work. */
const HIDE_TIME = 5000

export class Pawn extends MeleeUnit {
    protected hp = PAWN_PROPERTIES.MAX_HP
    formationTier = PAWN_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "PAWN" as const }
    private color!: PawnColor
    public actionType: "TREE" | "SHEEP" | "GOLD" | "NONE" = "NONE"
    public isPicking = false
    /** What the pawn worked on when it fled, and when it goes back to it. */
    private pausedWork?: { resource: Resource, at: number }
    
    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number,
        color?: PawnColor
    ) {
        super(scene, x, y, altitudeLevel, factionId);
        if(!color){
            const random = randomInt(0, 4)
            if(random == 0) color = "BLACK"
            else if(random == 1) color = "BLUE"
            else if(random == 2) color = "PURPLE"
            else if(random == 3) color = "RED"
            else color = "YELLOW"
        }
        this.color = color
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return PAWN_SPRITESHEETS[this.color].IDLE
    }

    playIdle(){
        if(this.isPicking){
            if(this.actionType == "TREE")
                this.play(PAWN_ANIMATIONS[this.color]["IDLE_WOOD"].key, true)
            else if(this.actionType == "SHEEP")
                this.play(PAWN_ANIMATIONS[this.color]["IDLE_MEAT"].key, true)
            else if(this.actionType == "GOLD")
                this.play(PAWN_ANIMATIONS[this.color]["IDLE_GOLD"].key, true)
            else 
                this.play(PAWN_ANIMATIONS[this.color]["IDLE"].key, true)
        } else {
            if(this.actionType == "TREE")
                this.play(PAWN_ANIMATIONS[this.color]["IDLE_AXE"].key, true)
            else if(this.actionType == "SHEEP")
                this.play(PAWN_ANIMATIONS[this.color]["IDLE_KNIFE"].key, true)
            else if(this.actionType == "GOLD")
                this.play(PAWN_ANIMATIONS[this.color]["IDLE_PICKAXE"].key, true)
            else 
                this.play(PAWN_ANIMATIONS[this.color]["IDLE"].key, true)
        }
    }
    playMove(){
        if(this.isPicking){
            if(this.actionType == "TREE")
                this.play(PAWN_ANIMATIONS[this.color]["RUN_WOOD"].key, true)
            else if(this.actionType == "SHEEP")
                this.play(PAWN_ANIMATIONS[this.color]["RUN_MEAT"].key, true)
            else if(this.actionType == "GOLD")
                this.play(PAWN_ANIMATIONS[this.color]["RUN_GOLD"].key, true)
            else 
                this.play(PAWN_ANIMATIONS[this.color]["RUN"].key, true)
        } else {
            if(this.actionType == "TREE")
                this.play(PAWN_ANIMATIONS[this.color]["RUN_AXE"].key, true)
            else if(this.actionType == "SHEEP")
                this.play(PAWN_ANIMATIONS[this.color]["RUN_KNIFE"].key, true)
            else if(this.actionType == "GOLD")
                this.play(PAWN_ANIMATIONS[this.color]["RUN_PICKAXE"].key, true)
            else 
                this.play(PAWN_ANIMATIONS[this.color]["RUN"].key, true)
        }
    }

    getDamage(): number {
        return PAWN_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return PAWN_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return PAWN_BASE_SPRITESHEET.size.height * PAWN_BASE_SPRITESHEET.scale
    }
    getWidth(): number {
        return PAWN_BASE_SPRITESHEET.size.width * PAWN_BASE_SPRITESHEET.scale
    }
    getUseAbilityRange(): number {
        return PAWN_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return PAWN_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return PAWN_PROPERTIES.ATTACK_DELAY
    }
    playUseAbility(){
        if(this.actionType == "TREE")
            this.play(PAWN_ANIMATIONS[this.color]["INTERACT_AXE"].key, true)
        else if(this.actionType == "SHEEP")
            this.play(PAWN_ANIMATIONS[this.color]["INTERACT_KNIFE"].key, true)
        else if(this.actionType == "GOLD")
            this.play(PAWN_ANIMATIONS[this.color]["INTERACT_PICKAXE"].key, true)
        else
            this.play(PAWN_ANIMATIONS[this.color]["INTERACT_KNIFE"].key, true)
    }
    protected getHpBarScale() {
        return PAWN_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return PAWN_HP_BAR.topDistanceRatio
    }

    isValidTarget(target: Entity): boolean {
        if(!target.active) return false
        return target instanceof Resource
    }
    canHelp(_ally: CombatEntity, _enemy: Unit): boolean {
        return false
    }
    protected isGuard(): boolean {
        return false
    }
    /** A pawn looks for its next resource on the whole map. */
    getFindTargetRange(): number {
        return Infinity
    }
    /** The nearest resource of a kind that the pawn can walk to, not further away than `range`. */
    findResource(
        ResourceClass: typeof Gold | typeof Sheep | typeof Pig | typeof Tree,
        range = this.getFindTargetRange()
    ): Resource | undefined{
        const { gamePhysics, gameMap } = this.scene as GameScene
        const resources = gamePhysics.resources.getChildren()
        let closestResource: Resource | undefined
        let closestDistance = range

        for(const resource of resources){
            if(!(resource instanceof ResourceClass) || !resource.active) continue

            const distance = Phaser.Math.Distance.Between(this.x, this.y, resource.x, resource.y)
            if(distance < closestDistance && gameMap.canReach(this.x, this.y, resource.x, resource.y + resource.getHeight() / 2 - 1, "land")){
                closestResource = resource
                closestDistance = distance
            }
        }

        return closestResource
    }

    canCounter(): boolean {
        return false
    }

    /** A pawn cannot fight: when it is hit, it runs to its castle, and goes back to its work a while later. */
    takeDamage(attacker: Unit): boolean {
        if(super.takeDamage(attacker)) return true
        const state = this.unitState
        const castle = (this.scene as GameScene).nearestCastle(this)
        const isBusy = state instanceof PawnUseAbilityState || state instanceof PawnApproachingTargetState
        if((!isBusy && !(state instanceof IdleState)) || !castle) return false
        if(Phaser.Math.Distance.Between(this.x, this.y, castle.x, castle.y) <= SAFE_DISTANCE) return false
        const resource = isBusy ? state.getTarget() : undefined
        const { x, y } = castle.getNearPosition()
        this.changeToMoveSate(x, y)
        if(resource instanceof Resource) this.pausedWork = { resource, at: this.scene.time.now + HIDE_TIME }
        return false
    }
    update(){
        super.update()
        if(!this.pausedWork || !(this.unitState instanceof IdleState) || this.scene.time.now < this.pausedWork.at) return
        const { resource } = this.pausedWork
        this.pausedWork = undefined
        this.changeToUseAbilityState(resource)
    }
    /** It fled and waits at its castle until it goes back to work. */
    isHiding(): boolean {
        return this.pausedWork !== undefined
    }
    orderMove(x: number, y: number): void {
        this.pausedWork = undefined
        super.orderMove(x, y)
    }
    orderTarget(target: Entity): void {
        this.pausedWork = undefined
        super.orderTarget(target)
    }
    public onClick(target: Entity): void {
        if(target instanceof Resource) this.changeToUseAbilityState(target)
    }

    /** Trees and gold are worked on lower than their centre, nearer to the ground they stand on, animals at its height. */
    getPlaceY(target: Entity): number {
        return target instanceof Tree || target instanceof Gold ? target.y + target.getHeight() * PLACE_OFF_CENTRE : target.y
    }

    /** `isInPlace`: see MeleeUnit. A pawn always goes to its place beside the resource first. */
    changeToUseAbilityState(target: Resource, _isChaseTarget = true, _isFindNewTarget = true, isInPlace = false){
        const newState = new PawnUseAbilityState(this, target, isInPlace)
        this.changeState(newState)
    }
    changeToCarryingResourceState(target: Resource, quantity: number){
        const newState = new PawnCarryingResourceState(this, target, quantity)
        this.changeState(newState)
    }
    changeToApproachingTarget(target: Entity, isFindNewTarget?: boolean): void {
        const newState = new PawnApproachingTargetState(this, target, isFindNewTarget)
        this.changeState(newState)
    }
    useAbilityOnTarget(target: Entity): boolean {
        if(!(target instanceof Resource)) return true
        return target.takeDamage(this)
    }
}
