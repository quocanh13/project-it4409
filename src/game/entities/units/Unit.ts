import * as Phaser from "phaser"
import { Entity } from "../Entity"
import { Building } from "../buildings/Building"
import { SpritesheetConfig } from "../../types/configs"
import { GameScene } from "../../scenes/GameScene"
import { CALL_FOR_HELP_RANGE, DEPTH, FINDING_TARGET_RANGE } from "../../configs/game"
import { DeathState, IdleState, MoveState, UnitState } from "./states/UnitState"
import { Resource } from "../resources/Resource"
import { CombatEntity } from "../CombatEntity"
import { UnitType } from "../../types/units"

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
    
    abstract playIdle(): void
    abstract playMove(): void
    abstract playUseAbility(): void
    abstract isTargetInRange(target?: Entity, range?: number): boolean
    abstract takeDamage(attacker: Unit): boolean
    abstract canCounter(attacker: Unit): boolean
    abstract canHelp(unit: Unit): boolean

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
    moveStraightTo(x: number, y: number){
        this.playMove()
        this.scene.physics.moveTo(this, x, y, this.getSpeed());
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
        const validTargets = candidates.filter(
            (entity) =>
                entity instanceof TargetType &&
                this.isTargetInRange(entity, range) &&
                this.isValidTarget(entity)
        )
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
        return preferredTargets[Phaser.Math.Between(0, preferredTargets.length - 1)]
    }
    useAbilityOnTarget(target: Entity): boolean {
        return target.takeDamage(this)
    }

    helpAlly(_ally: Unit, enemy: Unit){
        this.changeToUseAbilityState(enemy, true, false)
    }
    callForHelp(ally: Unit, enemy: Unit, range?: number){
        // if(!range) range = CALL_FOR_HELP_RANGE
        // const gameScene = this.scene as GameScene
        // const faction = gameScene.gamePhysics.getFaction(this.factionId)
        // for(const obj of faction.units.getChildren()){
        //     const unit = obj as Unit
        //     if(unit.canHelp(this) && Phaser.Math.Distance.Between(ally.x, ally.y, this.x, this.y) < CALL_FOR_HELP_RANGE) 
        //         unit.helpAlly(this, enemy)
        // }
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
        this.unitState.update()
    }
    destroy(fromScene?: boolean){
        this.unitState?.exit()
        this.hpBar?.destroy()
        this.active = false
        const gameScene = this.scene as GameScene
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
    changeToDeathState(){
        const unitState = new DeathState(this)
        this.changeState(unitState)
    }
}