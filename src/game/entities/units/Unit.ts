import * as Phaser from "phaser"
import { Entity } from "../Entity"
import { Building } from "../buildings/Building"
import { SpritesheetConfig } from "../../types/configs"
import { GameScene } from "../../scenes/GameScene"
import { CALL_FOR_HELP_DELAY, CALL_FOR_HELP_RANGE, DEPTH, FINDING_TARGET_RANGE, FOG } from "../../configs/game"
import { ApproachingTargetState, AttackMoveState, DeathState, IdleState, MoveState, UnitState, UseAbilityState } from "./states/UnitState"
import { Resource } from "../resources/Resource"
import { CombatEntity } from "../CombatEntity"
import { MovementLayer, NAV_CELL_SIZE, WorldPoint } from "../../pathfinding/NavMap"

/** Distance (px) at which a unit turns from one waypoint of its path to the next. */
const WAYPOINT_REACHED = 6

export abstract class Unit extends CombatEntity{
    public unitState!: UnitState
    protected canCallForHelp = true
    /** Destination of an attack-move interrupted by a fight, taken up again when the unit is idle. */
    resumeOrder?: WorldPoint
    /** Waypoints still ahead of the unit, the destination last. Empty when it does not follow a path. */
    private path: WorldPoint[] = []
    /** The destination last asked for, and whether the path leads all the way to it. */
    private requested: WorldPoint = { x: 0, y: 0 }
    private canReach = true
    private pathDone = false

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
    
    abstract playIdle(): void
    abstract playMove(): void
    abstract playUseAbility(): void
    abstract isTargetInRange(target?: Entity, range?: number): boolean
    abstract takeDamage(attacker: Unit): boolean
    abstract canCounter(attacker: Unit): boolean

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
        this.playIdle()
    }
    /** Flyers see further; a ranged unit sees at least as far as it can shoot. */
    getSightRange(): number {
        const base = this.altitudeLevel > 0 ? FOG.SIGHT.FLYING_UNIT : FOG.SIGHT.UNIT
        return Math.max(base, Math.ceil(this.getUseAbilityRange() / NAV_CELL_SIZE) + 1)
    }
    /** Where this unit moves. Swimmers override this with "water". */
    getMovementLayer(): MovementLayer {
        return "land"
    }
    moveStraightTo(x: number, y: number){
        this.clearPath()
        this.playMove()
        this.scene.physics.moveTo(this, x, y, this.getSpeed());
    }
    /** Walks (or swims) to (x, y) around water, cliffs and buildings. Flying units go straight over them. Calling it again for a
     * destination that moved a little (a walking target) keeps the path and only moves its end. */
    moveTo(x: number, y: number){
        const navigation = (this.scene as GameScene).navigation
        if(!navigation || this.altitudeLevel > 0) return this.moveStraightTo(x, y)
        const layer = this.getMovementLayer()
        const hasMovedLittle = this.path.length > 0
            && Phaser.Math.Distance.Between(this.requested.x, this.requested.y, x, y) < navigation.cellSize
        if(hasMovedLittle && this.canReach && navigation.isOpenAt(x, y, layer)){
            this.path[this.path.length - 1] = { x, y }
        }
        else if(!hasMovedLittle || this.canReach){
            this.path = navigation.findPath(this.x, this.y, x, y, layer)
            const end = this.path[this.path.length - 1]
            this.canReach = !!end && end.x === x && end.y === y
        }
        this.requested = { x, y }
        this.pathDone = this.path.length === 0
        if(this.pathDone){
            this.setVelocity(0, 0)
            return this.playIdle()
        }
        this.playMove()
        this.followPath()
    }
    /** True when the unit has walked its whole path, which ends short of a destination it cannot reach. */
    isAtPathEnd(){
        return this.pathDone
    }
    private clearPath(){
        this.path = []
        this.pathDone = false
    }
    /** Heads for the next waypoint; called every frame while there is a path. */
    private followPath(){
        if(this.path.length === 0 || this.pathDone || !this.body) return
        while(this.path.length > 1 && Phaser.Math.Distance.Between(this.x, this.y, this.path[0].x, this.path[0].y) <= WAYPOINT_REACHED)
            this.path.shift()
        const point = this.path[0]
        const distance = Phaser.Math.Distance.Between(this.x, this.y, point.x, point.y)
        // Within one frame of the destination: stop exactly on it (the states test small distances).
        if(this.path.length === 1 && distance <= this.getSpeed() * this.scene.game.loop.delta / 1000){
            this.setPosition(point.x, point.y)
            this.setVelocity(0, 0)
            this.pathDone = true
            // Stopped on the shore or below a cliff: do not keep running on the spot.
            if(!this.canReach) this.playIdle()
            return
        }
        if(Math.abs(point.x - this.x) > 2) this.faceToward(point.x)
        this.scene.physics.moveTo(this, point.x, point.y, this.getSpeed())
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
    /** The closest enemy (of another team) within sight that this unit can engage. */
    findEnemyInSight(): Entity | undefined {
        const gameScene = this.scene as GameScene
        const range = this.getSightRange() * NAV_CELL_SIZE
        let closest: Entity | undefined
        let best = range
        for(const faction of gameScene.gamePhysics.factions){
            if(!faction || faction.factionId === 0 || gameScene.fog.isSameTeam(faction.factionId, this.factionId)) continue
            for(const object of faction.entities.getChildren()){
                const entity = object as Entity
                // A unit on the ground cannot reach a flying one with a hand weapon.
                if(!entity.active || entity.altitudeLevel > this.altitudeLevel) continue
                const body = entity.body as Phaser.Physics.Arcade.Body | null
                if(!body) continue
                const distance = Math.hypot(
                    Phaser.Math.Clamp(this.x, body.x, body.right) - this.x,
                    Phaser.Math.Clamp(this.y, body.y, body.bottom) - this.y)
                // Fish and walkers can only fight each other across the shore when they are in range.
                const sameLayer = !(entity instanceof Unit) || entity.getMovementLayer() === this.getMovementLayer()
                if(distance < best && (sameLayer || this.isTargetInRange(entity))){
                    closest = entity
                    best = distance
                }
            }
        }
        return closest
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
        if(candidates.length === 0) return undefined

        const maxAttempts = candidates.length * 2
        for(let attempt = 0; attempt < maxAttempts; attempt++){
            const entity = candidates[Phaser.Math.Between(0, candidates.length - 1)]
            if(entity instanceof TargetType && this.isTargetInRange(entity, range) && this.isValidTarget(entity)) 
                return entity
        }
        return undefined
    }
    useAbilityOnTarget(target: Entity): boolean {
        return target.takeDamage(this)
    }

    canHelp(unit: Unit){
        return unit.factionId == this.factionId && unit.active && unit.unitState instanceof IdleState
    }
    helpAlly(_ally: Unit, enemy: Unit){
        this.changeToUseAbilityState(enemy, true, false)
    }
    callForHelp(ally: Unit, enemy: Unit, range?: number){
        if(!range) range = CALL_FOR_HELP_RANGE
        const gameScene = this.scene as GameScene
        const faction = gameScene.gamePhysics.getFaction(this.factionId)
        for(const obj of faction.units.getChildren()){
            const unit = obj as Unit
            if(this.canHelp(unit) && Phaser.Math.Distance.Between(ally.x, ally.y, this.x, this.y) < CALL_FOR_HELP_RANGE) 
                unit.helpAlly(this, enemy)
        }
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
        this.changeToUseAbilityState(target, true, true)
    }
    update(){
        super.update()
        this.followPath()
        this.unitState.update()
        if(this.resumeOrder && this.active && this.unitState instanceof IdleState){
            const { x, y } = this.resumeOrder
            this.resumeOrder = undefined
            this.changeState(new AttackMoveState(this, x, y))
        }
    }
    destroy(fromScene?: boolean){
        this.unitState?.exit()
        this.hpBar?.destroy()
        this.active = false
        super.destroy(fromScene)
    }
    changeState(unitState: UnitState){
        if(!this.active) return
        this.clearPath()
        this.unitState.exit()
        this.unitState = unitState
        this.unitState.enter()
    }
    changeToIdleState(){
        this.changeState(new IdleState(this))
    }
    changeToMoveSate(x: number, y: number, onMoveComplete: (()=> void) | undefined = undefined){
        // A new order to walk replaces an interrupted attack-move.
        this.resumeOrder = undefined
        this.changeState(new MoveState(this, x, y, onMoveComplete))
    }
    changeToDeathState(){
        const unitState = new DeathState(this)
        this.changeState(unitState)
    }
}