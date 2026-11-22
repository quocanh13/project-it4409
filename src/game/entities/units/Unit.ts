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
    isTargetInRange(
        target?: Entity,
        range?: number
    ): boolean {
        if(!this.body || !target || !target.body) return false

        range = range? range : this.getUseAbilityRange()
        const selfLeft = this.body.x
        const selfRight = this.body.x + this.body.width
        const selfTop = this.body.y
        const selfBottom = this.body.y + this.body.height

        const targetLeft = target.body.x
        const targetRight = target.body.x + target.body.width
        const targetTop = target.body.y
        const targetBottom = target.body.y + target.body.height

        const gapX = Math.max(0, targetLeft - selfRight, selfLeft - targetRight)
        const gapY = Math.max(0, targetTop - selfBottom, selfTop - targetBottom)

        return Math.hypot(gapX, gapY) <= range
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
        TargetType: typeof Entity | typeof Unit | typeof Building | typeof Resource
    ): Entity | undefined{
        const gameScene =  this.scene as GameScene
        const range = this.getFindTargetRange()
        for(const object of gameScene.gamePhysics.entities.getChildren()){
            const entity = object as Entity
            if(entity instanceof TargetType && this.isTargetInRange(entity, range) && this.isValidTarget(entity)) 
                return entity
        }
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
        for(const obj of gameScene.gamePhysics.units.getChildren()){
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