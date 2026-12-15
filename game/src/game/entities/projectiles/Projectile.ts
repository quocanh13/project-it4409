import * as Phaser from "phaser"
import { SpritesheetConfig } from "../../types/configs"
import { GameScene } from "../../scenes/GameScene"
import { Unit } from "../units/Unit"
import { Entity } from "../Entity"
import { FlyingState, IdleState, ProjectileState } from "./states/ProjectTilestate"
import { DEPTH } from "../../configs/game"
import { CombatEntity } from '../CombatEntity'

export abstract class Projectile extends Phaser.Physics.Arcade.Sprite{
    protected projectileState: ProjectileState

    abstract getDefaultSpritesheet(): SpritesheetConfig
    abstract playIdle(): void
    abstract playFlying(): void 

    constructor(
        scence: Phaser.Scene, 
        public shooter: Unit, 
        x: number, 
        y: number, 
        public factionId: number, 
        texture = ""
    ){
        super(scence, x, y, texture)
        this.factionId = factionId
        this.projectileState = new IdleState(this)
    }

    init(){
        const spritesheet = this.getDefaultSpritesheet()
        const gameScene = this.scene as GameScene

        gameScene.gamePhysics.addProjectile(this)
        gameScene.add.existing(this)
        gameScene.physics.add.existing(this)

        this.setTexture(spritesheet.key)
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setDepth(DEPTH.PROJECTILE)
    }

    faceToward(x: number){
        this.setFlipX(this.x > x)
    }

    onCollide(target: Entity){
        if(!(this.projectileState instanceof FlyingState)) return
        if(target != this.projectileState.target) return
        this.damageTarget(target)
        this.destroy()
    }

    protected damageTarget(target: Entity): void {
        const network = (this.scene as GameScene).network
        if (network && target.networkControlled && target instanceof CombatEntity)
            network.relayHit(target, this.shooter)
        else target.takeDamage(this.shooter)
    }

    changeState(projectileState: ProjectileState){
        if(!this.active) return
        this.projectileState.exit()
        this.projectileState = projectileState
        this.projectileState.enter()
    }
    changeToIdleState(){
        const idleState = new IdleState(this)
        this.changeState(idleState)
    }
    changeToFlyingState(x: number, y: number, v: number, alpha: number, target?: Entity){
        const flyingState = new FlyingState(this, x, y, v, alpha, target)
        this.changeState(flyingState)
    }

    update(): void {
        super.update()
        this.projectileState.update()
    }
}
