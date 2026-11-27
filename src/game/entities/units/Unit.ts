import * as Phaser from "phaser"
import { Entity } from "../Entity"
import { Building } from "../buildings/Building"
import { SpritesheetConfig } from "../../types/configs"
import { GameScene } from "../../scenes/GameScene"
import { CALL_FOR_HELP_DELAY, CALL_FOR_HELP_RANGE, DEPTH, FINDING_TARGET_RANGE } from "../../configs/game"
import { ApproachingTargetState, DeathState, IdleState, MoveState, UnitState, UseAbilityState } from "./states/UnitState"
import { Resource } from "../resources/Resource"
import { CombatEntity } from "../CombatEntity"

export abstract class Unit extends CombatEntity{
    protected unitState!: UnitState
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
    canCounter(_attacker: Unit){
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
        if(!this.canCounter(attacker)) return false
        if(this.unitState instanceof UseAbilityState){
            const target = this.unitState.getTarget()
            if(target instanceof CombatEntity && attacker.formationTier < target.formationTier){
                this.changeToUseAbilityState(attacker, true)
                return false
            }
        } else this.changeToUseAbilityState(attacker, true)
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