import * as Phaser from 'phaser';
import { LANCER_SPRITESHEETS } from '../../configs/spritesheets/units/lancer';
import { LANCER_ANIMATIONS } from '../../configs/animations/units/lancer';
import { LANCER_DIRECTION, LancerAction, LancerColor, LancerDirection } from '../../types/units';
import { LANCER_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Units';
import { GameScene } from '../../scenes/GameScene';

export class Lancer extends Unit {
    protected hp = LANCER_PROPERTIES.MAX_HP
    private color!: LancerColor

    private targetX?: number
    private targetY?: number
    private attackTarget?: Unit
    private attackCompleteCallback?: () => void
    isAttacking: boolean = false
    isMoving: boolean = false

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        color: LancerColor
    ) {
        const spritesheet = LANCER_SPRITESHEETS[color].IDLE
        super(scene, x, y, spritesheet.key);

        this.color = color
        
        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.units.add(this)

        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.play(LANCER_ANIMATIONS[color].IDLE)
    }

    idle(){
        this.play(LANCER_ANIMATIONS[this.color]["IDLE"].key, true)
        this.setVelocityX(0)
        this.setVelocityY(0)
    }

    defend(direction: LancerDirection){
        const action = `${direction}_DEFENCE` as LancerAction
        this.play(LANCER_ANIMATIONS[this.color][action].key, true)
    }

    moveTo(x: number, y: number){
        this.cancelAttack()

        this.targetX = x
        this.targetY = y
        this.isMoving = true

        if(this.targetX < this.x) this.setFlipX(true)
        else this.setFlipX(false)

        this.play(LANCER_ANIMATIONS[this.color]["RUN"].key, true)
        this.scene.physics.moveTo(this, x, y, LANCER_PROPERTIES.SPEED);
    }

    getDamage(): number {
        return LANCER_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return LANCER_PROPERTIES.MAX_HP
    }

    attack(target: Unit){
        if(target != this.attackTarget || !this.isAttacking) return
        if(!this.isTargetInRange(target, LANCER_PROPERTIES.ATTACK_RANGE)){
            this.idle()
            this.cancelAttack()
            return
        }

        this.clearAttackCallback()

        const direction = this.getDirectionTo(target)
        const action = `${direction}_ATTACK` as LancerAction

        this.play(LANCER_ANIMATIONS[this.color][action].key, true)

        this.attackCompleteCallback = () => {
            this.defend(LANCER_DIRECTION[2])

            if(target != this.attackTarget || !this.isAttacking) return

            target.takeDamage(this)

            const callback = this.attackCompleteCallback
            setTimeout(()=>{
                if(this.attackCompleteCallback !== callback) return
                this.attack(target)
            }, LANCER_PROPERTIES.ATTACK_DELAY)
        }

        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.attackCompleteCallback)
    }

    private clearAttackCallback(){
        if(!this.attackCompleteCallback) return

        this.off(
            Phaser.Animations.Events.ANIMATION_COMPLETE,
            this.attackCompleteCallback
        )
        this.attackCompleteCallback = undefined
    }

    private cancelAttack(){
        this.clearAttackCallback()
        this.isAttacking = false
        this.attackTarget = undefined
    }

    takeDamage(enemy: Unit){
        const enemyDamage = enemy.getDamage()
        this.hp -= enemyDamage
        if(this.hp <= 0) this.die()
    }

    die(){
        this.destroy()
    }

    update(){
        if (!this.isMoving) return;

        const distance = Phaser.Math.Distance.Between(
            this.x,
            this.y,
            this.targetX!,
            this.targetY!
        );

        if (distance <= 5) {
            this.setVelocity(0, 0);
            this.isMoving = false;
            this.targetX = undefined
            this.targetY = undefined
            this.idle();
        }
    }
    useAbility(target: Unit): void {
        if (!this.isTargetInRange(target, LANCER_PROPERTIES.ATTACK_RANGE)) return
        if(target == this.attackTarget) return

        this.isAttacking = true
        this.attackTarget = target
        this.attack(target)
    }

    private getDirectionTo(target: Unit): LancerDirection {
        const dx = target.x - this.x
        const dy = target.y - this.y

        this.setFlipX(dx < 0)

        if (Math.abs(dx) > Math.abs(dy)) return "RIGHT"
        if (Math.abs(dy) > Math.abs(dx)) return dy < 0 ? "UP" : "DOWN"
        return dy < 0 ? "UPRIGHT" : "DOWNRIGHT"
    }
}
