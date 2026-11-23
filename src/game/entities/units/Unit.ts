import * as Phaser from "phaser"
import { Entity } from "../Entity"
import { Building } from "../buildings/Building"
import { SpritesheetConfig } from "../../types/configs"
import { GameScene } from "../../scenes/GameScene"
import { CALL_FOR_HELP_DELAY, CALL_FOR_HELP_RANGE, DEPTH, FINDING_TARGET_RANGE } from "../../configs/game"
import { ApproachingTargetState, DeathState, IdleState, MoveState, UnitState, UseAbilityState } from "./states/UnitState"
import { Resource } from "../resources/Resource"
import { CombatEntity } from "../CombatEntity"
import { MovementLayer, WorldPoint } from "../../terrains/GameMap"

export abstract class Unit extends CombatEntity{
    protected unitState!: UnitState
    /** Waypoints of the path the unit is walking (empty when it stands still), and the next one to reach. */
    path: WorldPoint[] = []
    pathIndex = 0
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
    
    abstract playIdle(): void
    abstract playMove(): void
    abstract playUseAbility(): void
    abstract isTargetInRange(target?: Entity, range?: number): boolean

    constructor(scene: Phaser.Scene, x: number, y: number, factionId: number, texture = ""){
        super(scene, x, y, texture)
        this.factionId = factionId
        this.unitState = new IdleState(this)
    }

    init(){
        const spritesheet = this.getDefaultSpritesheet()
        this.setTexture(spritesheet.key, 0)
        
        const gameScene = this.scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.gamePhysics.addUnit(this)

        this.setDepth(DEPTH.UNIT)
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.playIdle()
    }
    moveStraightTo(x: number, y: number){
        this.playMove()
        this.scene.physics.moveTo(this, x, y, this.getSpeed());
    }
    /** Where this unit can move. Units walk on land; swimmers override this with "water". */
    getMovementLayer(): MovementLayer {
        return "land"
    }
    /** Waypoints of the way from the unit to (x, y) around water, cliffs and objects, using stairs to change
     * level. Empty if the unit cannot move at all; a straight line if the scene has no map. */
    planPath(x: number, y: number): WorldPoint[] {
        const map = (this.scene as GameScene).map
        if (!map) return [{ x, y }]
        const body = this.body as Phaser.Physics.Arcade.Body
        return map.findPath(body.center.x, body.center.y, x, y, this.getMovementLayer())
    }
    /** Radius (px) of the circle other units cannot enter (see UnitCollision): a bit less than half the body. */
    getCollisionRadius(): number {
        const body = this.body as Phaser.Physics.Arcade.Body | null
        if (!body) return 0
        return Math.min(body.width, body.height) * 0.35
    }
    /** How hard the unit is to push aside: an idle unit makes way, a fighting unit holds its ground. */
    getCollisionWeight(): number {
        if (this.unitState instanceof UseAbilityState) return 4
        if (this.unitState instanceof MoveState || this.unitState instanceof ApproachingTargetState) return 2
        return 1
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
        previousTarget?: Entity
    ): Entity | undefined{
        const gameScene =  this.scene as GameScene
        const range = this.getFindTargetRange()

        // Only look for a replacement in the same faction as the previous target
        const factionId = previousTarget instanceof CombatEntity ? previousTarget.factionId : undefined
        const candidates: Entity[] = []
        for(const faction of gameScene.gamePhysics.factions){
            if(!faction) continue
            if(factionId !== undefined && faction.factionId !== factionId) continue
            for(const object of faction.entities.getChildren())
                candidates.push(object as Entity)
        }
        if(candidates.length === 0) return undefined

        // Randomly probe the candidates instead of always taking the first valid one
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
    callForHelp(_ally: Unit, enemy: Unit, range?: number){
        if(!range) range = CALL_FOR_HELP_RANGE
        const gameScene = this.scene as GameScene
        const faction = gameScene.gamePhysics.getFaction(this.factionId)
        for(const obj of faction.units.getChildren()){
            const unit = obj as Unit
            if(this.canHelp(unit)) 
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
    canCounter(){
        if(this.unitState instanceof MoveState || this.unitState instanceof UseAbilityState) return false
        return true
    }
    takeDamage(attacker: Unit): boolean {
        this.hp -= attacker.getDamage()
        this.updateHpBar()
        // if(this.canCallForHelp){
        //     this.canCallForHelp = false
        //     this.scene.time.delayedCall(CALL_FOR_HELP_DELAY, () => this.canCallForHelp = true)
        //     this.callForHelp(this, attacker)
        // }
        if(this.hp <= 0){
            this.destroy()
            return true
        }
        if(this.unitState instanceof UseAbilityState){
            const target = this.unitState.getTarget()
            if(target instanceof CombatEntity && attacker.formationTier < target.formationTier){
                this.changeToUseAbilityState(attacker, true)
                return false
            }
        }
        if(this.canCounter()) this.changeToUseAbilityState(attacker, true)
        return false
    }

    update(){
        super.update()
        this.unitState.update()
    }
    destroy(fromScene?: boolean){
        this.unitState?.exit()
        this.hpBar?.destroy()
        this.active = false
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
    changeToMoveSate(x: number, y: number){
        this.changeState(new MoveState(this, x, y))
    }
    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false){
        this.changeState(new UseAbilityState(this, target, isChaseTarget, isFindNewTarget))
    }
    changeToDeathState(){
        const unitState = new DeathState(this)
        this.changeState(unitState)
    }
    changeToApproachingTarget(target: Entity, isFindNewTarget = false){
        const approachingState = new ApproachingTargetState(this, target, isFindNewTarget)
        this.changeState(approachingState)
    }
}