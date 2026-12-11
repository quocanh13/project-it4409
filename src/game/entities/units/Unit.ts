import * as Phaser from "phaser"
import { Entity } from "../Entity"
import { Building } from "../buildings/Building"
import { SpritesheetConfig } from "../../types/configs"
import { GameScene } from "../../scenes/GameScene"
import { DEPTH, FINDING_TARGET_RANGE } from "../../configs/game"
import { DeathState, IdleState, MoveState, OnBoatState, UnitState } from "./states/UnitState"
import { Resource } from "../resources/Resource"
import { CombatEntity } from "../CombatEntity"
import { UnitType } from "../../types/units"
import type { MovementLayer } from "../../types/maps"
import { Boat } from "../Boat"

export abstract class Unit extends CombatEntity{
    public unitState!: UnitState
    protected canCallForHelp = true

    protected useAbilityCompleCallback?: (
        animation: Phaser.Animations.Animation,
        frame: Phaser.Animations.AnimationFrame
    ) => void

    abstract getDefaultSpritesheet(): SpritesheetConfig
    abstract getDamage(): number
    abstract getMaxHp(): number
    abstract getHeight(): number
    abstract getWidth(): number
    abstract getSpeed(): number
    abstract getUseAbilityRange(): number
    abstract getUseAbilityDelay(): number
    abstract getUnitType(): UnitType

    /** Radius used by the crowd-separation pass. Keep it smaller than the sprite
     * width so units can pass one another without visibly drifting too far apart. */
    getCollisionRadius(): number {
        return Math.max(8, Math.min(this.getWidth(), this.getHeight()) * 0.35)
    }

    /** Heavier units yield less when two units overlap. */
    getCollisionWeight(): number {
        return Math.max(1, this.getWidth() * this.getHeight())
    }
    
    abstract playIdle(): void
    abstract playMove(): void
    abstract playUseAbility(): void
    abstract isTargetInRange(target?: Entity, range?: number): boolean
    abstract takeDamage(attacker: Unit): boolean
    abstract canCounter(attacker: Unit): boolean
    abstract canHelp(ally: CombatEntity, enemy: Unit): boolean

    abstract changeToApproachingTarget(target: Entity, isFindNewTarget: boolean): void
    abstract changeToUseAbilityState(target: Entity, isChaseTarget: boolean, isFindNewTarget: boolean): void

    constructor(scene: Phaser.Scene, x: number, y: number, altitudeLevel: number, factionId: number, texture = ""){
        super(scene, x, y, altitudeLevel, texture)
        this.factionId = factionId
        this.unitState = new IdleState(this)
        this.setDepth(DEPTH.UNIT)
    }

    init(){
        const spritesheet = this.getDefaultSpritesheet()
        this.setTexture(spritesheet.key, 0)
        
        const gameScene = this.scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.gamePhysics.addUnit(this)

        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        ;(this.body as Phaser.Physics.Arcade.Body).updateBounds()
        this.playIdle()
    }
    /** Sets the velocity towards a point, without touching the animation. */
    moveTo(x: number, y: number){
        this.scene.physics.moveTo(this, x, y, this.getSpeed());
    }
    moveStraightTo(x: number, y: number){
        this.playMove()
        this.moveTo(x, y)
    }
    /** The layer of the map this unit moves on; flying units have none and go straight. */
    getMovementLayer(): MovementLayer | undefined {
        return "land"
    }
    faceToward(x: number){
        if(!this.body) return
        if(this.x > x) this.setFlipX(true)
        else this.setFlipX(false)
    }
    
    isValidTarget(target?: Entity): boolean{
        if(!target || !target.active) return false
        if(!(target instanceof Unit) && !(target instanceof Building)) return false
        return true
    }
    // A unit standing on a ranged building has to be attacked through that building
    isOnRangedBuilding(): boolean{
        return false
    }
    isAlly(target: CombatEntity){
        return this.factionId === target.factionId
    }

    canUseAbility(target?: Entity): boolean {
        if(!this.isValidTarget(target)) return false
        if(!this.isTargetInRange(target)) return false
        return true
    }
    getFindTargetRange(): number{
        return FINDING_TARGET_RANGE + this.getUseAbilityRange()
    }
    findTarget(
        TargetType: typeof Entity | typeof Unit | typeof Building | typeof Resource,
        previousTarget?: Entity,
        range?: number
    ): Entity | undefined{
        const gameScene =  this.scene as GameScene
        range = range? range : this.getFindTargetRange()

        const factionId = previousTarget instanceof CombatEntity ? previousTarget.factionId : undefined
        const candidates: Entity[] = []
        for(const faction of gameScene.gamePhysics.factions){
            if(!faction) continue
            if(factionId !== undefined && faction.factionId !== factionId) continue
            for(const object of faction.entities.getChildren())
                candidates.push(object as Entity)
        }
        const validTargets = candidates.filter((entity) => {
            if(!(entity instanceof TargetType) || !this.isValidTarget(entity)) return false
            // Enemy units standing on a ranged building are attacked through the building, never picked automatically
            if(entity instanceof Unit && !this.isAlly(entity) && entity.isOnRangedBuilding()) return false
            return this.isTargetInRange(entity, range)
        })
        if(validTargets.length === 0) return undefined

        const combatTargets = validTargets.filter(
            (entity): entity is CombatEntity => entity instanceof CombatEntity
        )
        const targetsWithFormation = combatTargets.length > 0 ? combatTargets : validTargets
        const lowestFormationTier = Math.min(
            ...targetsWithFormation.map((target) =>
                target instanceof CombatEntity ? target.formationTier : Infinity
            )
        )
        const preferredTargets = targetsWithFormation.filter(
            (target) =>
                !(target instanceof CombatEntity) ||
                target.formationTier === lowestFormationTier
        )
        return preferredTargets.sort((a, b) =>
            Phaser.Math.Distance.Squared(this.x, this.y, a.x, a.y) -
            Phaser.Math.Distance.Squared(this.x, this.y, b.x, b.y) || a.networkId - b.networkId
        )[0]
    }
    useAbilityOnTarget(target: Entity): boolean {
        const network = (this.scene as GameScene).network
        if (network && target.networkControlled && target instanceof CombatEntity) {
            network.relayHit(target, this)
            return false
        }
        return target.takeDamage(this)
    }

    helpAlly(_ally: Entity, enemy: Unit){
        this.changeToUseAbilityState(enemy, true, false)
    }

    isFullHp(){
        return this.hp >= this.getMaxHp()
    }
    updateHpBar(){
        const p = this.hp/this.getMaxHp()
        this.hpBar.setFill(p)
    }
    takeHealing(healedHp: number): boolean{
        this.hp = Math.min(this.hp + healedHp, this.getMaxHp())
        this.updateHpBar()
        if(this.hp >= this.getMaxHp()) return true
        return false
    }

    public onClick(target: Entity): void {
        console.log(target)
        if(target instanceof Boat)
            this.changeToOnBoatState(target)
        else {
            this.changeToUseAbilityState(target, true, true)
        }
    }
    update(){
        super.update()
        if (this.networkControlled) return
        this.unitState.update()
    }
    destroy(fromScene?: boolean){
        this.unitState?.exit()
        this.hpBar?.destroy()
        this.active = false
        const gameScene = this.scene as GameScene
        if (this.factionId === gameScene.gameState.factionId)
            gameScene.gameState.returnCapacity(this.getUnitType())
        super.destroy(fromScene)
    }
    changeState(unitState: UnitState){
        if(!this.active) return
        this.unitState.exit()
        this.unitState = unitState
        this.unitState.enter()
    }
    changeToIdleState(){
        this.changeState(new IdleState(this))
    }
    changeToMoveSate(x: number, y: number, onMoveComplete: (()=> void) | undefined = undefined){
        this.changeState(new MoveState(this, x, y, onMoveComplete))
    }
    changeToOnBoatState(boat: Boat){
        const newState = new OnBoatState(this, boat)
        this.changeState(newState)
    }
    changeToDeathState(){
        const unitState = new DeathState(this)
        this.changeState(unitState)
    }
}
