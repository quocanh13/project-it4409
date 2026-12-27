import * as Phaser from "phaser"
import { Entity } from "../Entity"
import { Building } from "../buildings/Building"
import { SpritesheetConfig } from "../../types/configs"
import { GameScene } from "../../scenes/GameScene"
import { DEPTH, FINDING_TARGET_RANGE, HEALER_LOOK_RANGE, LEASH } from "../../configs/game"
import { BUILDING_GROUND_FOOTPRINT } from "../../configs/buildable"
import { ApproachingTargetState, BoardState, DeathState, IdleState, MoveState, OnBoatState, UnitState, UseAbilityState } from "./states/UnitState"
import { Resource } from "../resources/Resource"
import { CombatEntity } from "../CombatEntity"
import { UnitType } from "../../types/units"
import type { MovementLayer } from "../../types/maps"
import type { Boat } from "../Boat"

/** An idle unit this near (px) to its post stays where it is. */
const AT_POST = 40

export abstract class Unit extends CombatEntity{
    public unitState!: UnitState
    protected canCallForHelp = true
    /** The scene's time (ms) from which the unit may use its ability again. */
    private abilityReadyAt = 0
    /** Where the unit stood when it left its place on its own (to attack, to help): it comes back here. */
    private guardPost?: { x: number, y: number }
    /** The enemy the player sent the unit at. When something else draws the unit off, it comes back to it. */
    protected orderedTarget?: Entity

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
        gameScene.gameStateOf(this.factionId)?.takeCapacity(this.getUnitType())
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
        return !(target instanceof Unit && target.getBoat())
    }
    /** Units that heal, and do not fight. */
    isHealer(): boolean {
        return false
    }
    /** Distance (px) between the bodies of the unit and the target; 0 when they touch. Of a building only the part that
     * stands on the ground counts: units walk behind its roof, far from its walls. */
    gapTo(target: Entity): number {
        const a = this.body!, b = target.body!, top = this.getTopOf(target)
        return Math.hypot(
            Math.max(0, b.x - (a.x + a.width), a.x - (b.x + b.width)),
            Math.max(0, top - (a.y + a.height), a.y - (b.y + b.height))
        )
    }
    /** Where the part of the target that the unit can reach begins. */
    protected getTopOf(target: Entity): number {
        const { y, height } = target.body!
        return target instanceof Building ? y + height * (1 - BUILDING_GROUND_FOOTPRINT.height) : y
    }
    /** Whether the unit can use its ability on the target from where it stands, or finds a way to it. */
    canGetTo(target: Entity): boolean {
        if(this.isTargetInRange(target)) return true
        const layer = this.getMovementLayer()
        return !layer || (this.scene as GameScene).gameMap.canReach(this.x, this.y, target.x, target.y, layer)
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
    /** The unit has just used its ability: it rests for its delay, after the `rest` (ms) of the animation. It is kept
     * on the unit, not in its state, so that a new order does not skip it. */
    startAbilityCooldown(rest = 0){
        this.abilityReadyAt = this.scene.time.now + rest + this.getUseAbilityDelay()
    }
    /** How long (ms) the unit still has to wait before it may use its ability again. */
    getAbilityCooldown(): number {
        return Math.max(0, this.abilityReadyAt - this.scene.time.now)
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
        return target.takeDamage(this)
    }

    /** Like a unit that fights back, it goes on to the enemies around when this one is dead, and home when there are none. */
    helpAlly(_ally: Entity, enemy: Unit){
        this.changeToUseAbilityState(enemy, true, true)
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
        if(target instanceof CombatEntity) this.changeToUseAbilityState(target, true, true)
    }

    // ---------------------------------------------------------------- orders of the player
    /** Orders of the player come through orderMove and orderTarget: after them the unit has no post to go back to. A
     * unit on a boat goes where the boat goes. */
    orderMove(x: number, y: number): void {
        if(this.getBoat()) return
        this.orderedTarget = undefined
        this.changeToMoveSate(x, y)
        this.guardPost = undefined
    }
    orderTarget(target: Entity): void {
        if(this.getBoat()) return
        this.orderedTarget = target instanceof CombatEntity && !this.isAlly(target) && !this.isHealer() ? target : undefined
        if(this.canBoard(target)) this.changeState(new BoardState(this, target as Boat))
        else this.onClick(target)
        this.guardPost = undefined
    }
    /** Whether the unit was sent at an enemy and has not given up on it (the enemy may be dead by now). */
    hasOrderedTarget(): boolean {
        return this.orderedTarget !== undefined
    }
    /** The unit is done with what drew it off: it goes back to the enemy it was sent at, if it is still there and the
     * unit can get to it. Returns whether it does. */
    resumeOrder(): boolean {
        const target = this.orderedTarget
        if(!target || this.currentTarget() === this.resolveAttackTarget(target)) return false
        if(!this.isValidTarget(target) || !this.canGetTo(target)) return false
        this.onClick(target)
        this.guardPost = undefined
        return true
    }
    private currentTarget(): Entity | undefined {
        const state = this.unitState
        return state instanceof UseAbilityState || state instanceof ApproachingTargetState ? state.getTarget() : undefined
    }
    /** What the unit attacks to hit the target. */
    protected resolveAttackTarget(target: Entity): Entity {
        return target
    }
    /** Whether the target is a boat that the unit may get on. Flying units cross the water on their own. */
    canBoard(target: Entity): boolean {
        return target instanceof Unit && target.getUnitType() === "BOAT" && this.getUnitType() !== "BOAT"
            && this.isAlly(target) && this.getMovementLayer() !== undefined
    }
    /** The boat the unit is on, if any. */
    getBoat(): Boat | undefined {
        return this.unitState instanceof OnBoatState ? this.unitState.boat : undefined
    }

    // ---------------------------------------------------------------- on its own
    /** Whether the unit leaves its place on its own to fight or heal, and comes back to it. */
    protected isGuard(): boolean {
        return true
    }
    /** Called now and then while the unit is idle: it goes back to the enemy it was sent at, or to where it stood
     * before it fought back or helped an ally; a healer heals an ally that is near. Enemies that only come near are left
     * alone. */
    lookAround(): void {
        if(!this.isGuard() || this.resumeOrder()) return
        const ally = this.isHealer() ? this.findNearby() : undefined
        if(ally) return this.changeToUseAbilityState(ally, true, true)
        this.returnToPost()
    }
    /** The nearest enemy that is near (healers: wounded ally) and that the unit can get to. The animals that belong to
     * nobody are left alone. */
    protected findNearby(): Unit | undefined {
        const range = Math.max(this.isHealer() ? HEALER_LOOK_RANGE : 0, this.getUseAbilityRange())
        let best: Unit | undefined
        let least = range
        for(const faction of (this.scene as GameScene).gamePhysics.factions){
            if(!faction || (faction.factionId === this.factionId) !== this.isHealer()) continue
            if(faction.factionId === 0 && !this.isHealer()) continue
            for(const object of faction.units.getChildren()){
                const unit = object as Unit
                if(unit === this || !this.isValidTarget(unit) || unit.isOnRangedBuilding()) continue
                const distance = Phaser.Math.Distance.Between(this.x, this.y, unit.x, unit.y)
                if(distance >= least || !this.isTargetInRange(unit, range) || !this.canGetTo(unit)) continue
                best = unit
                least = distance
            }
        }
        return best
    }
    private returnToPost(): void {
        const post = this.guardPost
        if(!post) return
        if(Phaser.Math.Distance.Between(this.x, this.y, post.x, post.y) <= AT_POST){
            this.guardPost = undefined
            return
        }
        this.changeToMoveSate(post.x, post.y, () => {
            this.guardPost = undefined
            this.changeToIdleState()
        })
    }

    update(){
        super.update()
        if (this.networkControlled) return
        // It does not let itself be drawn away.
        if(this.guardPost && this.unitState instanceof ApproachingTargetState &&
            Phaser.Math.Distance.Between(this.x, this.y, this.guardPost.x, this.guardPost.y) > LEASH) this.returnToPost()
        this.unitState.update()
    }
    destroy(fromScene?: boolean){
        this.unitState?.exit()
        this.hpBar?.destroy()
        this.active = false
        const gameScene = this.scene as GameScene
        gameScene.gameStateOf(this.factionId)?.returnCapacity(this.getUnitType())
        super.destroy(fromScene)
    }
    changeState(unitState: UnitState){
        if(!this.active) return
        if(this.unitState instanceof IdleState && this.isGuard() &&
            (unitState instanceof UseAbilityState || unitState instanceof ApproachingTargetState))
            this.guardPost ??= { x: this.x, y: this.y }
        this.unitState.exit()
        this.unitState = unitState
        this.unitState.enter()
    }
    changeToIdleState(){
        // It stops although it was going for the enemy it was sent at (or that one is dead): it has given up on it.
        const ordered = this.orderedTarget
        if(ordered && (!ordered.active || this.currentTarget() === this.resolveAttackTarget(ordered))) this.orderedTarget = undefined
        this.changeState(new IdleState(this))
    }
    changeToMoveSate(x: number, y: number, onMoveComplete: (()=> void) | undefined = undefined){
        this.changeState(new MoveState(this, x, y, onMoveComplete))
    }
    changeToDeathState(){
        const unitState = new DeathState(this)
        this.changeState(unitState)
    }
}
