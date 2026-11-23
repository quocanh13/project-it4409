import * as Phaser from 'phaser';
import { PawnColor } from '../../../types/units';
import { PAWN_ANIMATIONS } from '../../../configs/animations/units/pawn';
import { PAWN_SPRITESHEETS, PAWN_BASE_SPRITESHEET } from '../../../configs/spritesheets/units/soldiers/pawn';
import { PAWN_PROPERTIES } from '../../../configs/properties/units';
import { MeleeUnit } from '../MeleeUnit';
import { Entity } from '../../Entity';
import { Resource } from '../../resources/Resource';
import { Tree } from '../../resources/Tree';
import { Sheep } from '../../resources/Sheep';
import { Gold } from '../../resources/Gold';
import { PAWN_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';

export class Pawn extends MeleeUnit {
    protected hp = PAWN_PROPERTIES.MAX_HP
    formationTier = PAWN_PROPERTIES.FORMATION_TIER
    private color!: PawnColor

    private actionType: "TREE" | "SHEEP" | "GOLD" | "NONE" = "NONE"
    private isPicking = false
    
    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        factionId: number,
        color: PawnColor
    ) {
        super(scene, x, y, factionId);
        this.color = color
        this.init()
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return PAWN_SPRITESHEETS[this.color].IDLE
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
    getUseAbilityRange(): number {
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

    isValidTarget(target: Entity): boolean {
        if(!target.active) return false
        return target instanceof Resource
    }

    canCounter(): boolean {
        return false
    }

    changeToUseAbilityState(target: Entity, isChaseTarget = false, isFindNewTarget = false){
        this.isPicking = false
        if(target instanceof Tree)
            this.actionType = "TREE"
        else if(target instanceof Sheep)
            this.actionType = "SHEEP"
        else if(target instanceof Gold)
            this.actionType = "GOLD"
        else
            this.actionType = "NONE"
        super.changeToUseAbilityState(target, isChaseTarget, isFindNewTarget)
    }

    useAbilityOnTarget(target: Entity): boolean {
        if(!(target instanceof Resource)) return true
        const destroyed = target.takeDamage(this)
        if(destroyed) this.isPicking = true
        return destroyed
    }
}
