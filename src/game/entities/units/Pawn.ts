import * as Phaser from 'phaser';
import { PawnColor } from '../../types/units';
import { PAWN_ANIMATIONS } from '../../configs/animations/units/pawn';
import { PAWN_SPRITESHEETS, PAWN_BASE_SPRITESHEET } from '../../configs/spritesheets/units/pawn';
import { PAWN_PROPERTIES } from '../../configs/properties/units';
import { Unit } from './Unit';
import { Entity } from '../Entity';
import { GameScene } from '../../scenes/GameScene';
import { Resource } from '../resources/Resource';
import { Tree } from '../resources/Tree';
import { Sheep } from '../resources/Sheep';
import { Gold } from '../resources/Gold';
import { PAWN_HP_BAR } from '../../ui/hp_bar/config/units';

export class Pawn extends Unit {
    protected hp = PAWN_PROPERTIES.MAX_HP
    private color!: PawnColor

    private actionType: "TREE" | "SHEEP" | "GOLD" | "NONE"
    private isPicking = false
    
    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        color: PawnColor
    ) {
        const spritesheet = PAWN_SPRITESHEETS[color].IDLE
        super(scene, x, y, spritesheet.key);
        
        this.color = color

        const gameScene = scene as GameScene
        gameScene.add.existing(this);
        gameScene.physics.add.existing(this);
        gameScene.entities.add(this)

        this.setInteractive();
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
        this.setCollideWorldBounds(true);
        this.actionType = "NONE"
        this.play(PAWN_ANIMATIONS[color].IDLE)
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
    getAttackRange(): number {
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

    canUseAbility(target: Entity){
        if(!(target instanceof Resource)) return false
        if(target != this.attackTarget || !this.isUsingAbility || !target.active) return false
        if(!this.isTargetInRange(target, this.getAttackRange())) return false
        return true
    }

    useAbility(target: Entity){
        if(!this.canUseAbility(target)){
            this.idle()
            this.cancelUseAbility()
            return
        }
        this.isPicking = false
        this.clearUseAbilityCallback()

        const targetX = target.body!.x + target.body!.width / 2
        if(targetX < this.body!.x)
            this.setFlipX(true)
        else
            this.setFlipX(false)
        if(target instanceof Tree){
            this.actionType = "TREE"
        } else if(target instanceof Sheep){
            this.actionType = "SHEEP"
        } else if(target instanceof Gold){
            this.actionType = "GOLD"
        } else {
            this.actionType = "NONE"
        }
        this.playUseAbility()

        this.useAbilityCompleCallback = () => {
            this.idle()

            if(!this.canUseAbility(target)) return

            if(target.takeDamage(this)){
                this.isPicking = true
                this.clearUseAbilityCallback()
                this.cancelUseAbility()
            }

            const callback = this.useAbilityCompleCallback
            setTimeout(()=>{
                if(this.useAbilityCompleCallback !== callback) return
                this.useAbility(target)
            }, PAWN_PROPERTIES.ATTACK_DELAY)
        }

        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.useAbilityCompleCallback)
    }

    takeDamage(enemy: Unit){
        const enemyDamage = enemy.getDamage()
        this.hp -= enemyDamage
        this.updateHpBar()
        if(this.hp <= 0){
            this.die()
            return true
        }
        return false
    }
}
