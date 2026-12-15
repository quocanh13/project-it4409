import * as Phaser from 'phaser';
import { BOMB_FISH_SPRITESHEETS } from '../../../configs/spritesheets/units/fishes/bomb_fish';
import { BOMB_FISH_ANIMATIONS } from '../../../configs/animations/units/bomb_fish';
import { BOMB_FISH_PROPERTIES } from '../../../configs/properties/units';
import { Entity } from '../../Entity';
import { Bomb } from '../../projectiles/Bomb';
import { calculateAlphaByTime } from '../../../utils/physic';
import { BOMB_FISH_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { RangedUnit } from '../RangedUnit';
import { MovementLayer } from '../../../terrains/GameMap';

export class BombFish extends RangedUnit {
    protected hp = BOMB_FISH_PROPERTIES.MAX_HP
    formationTier = BOMB_FISH_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "BOMB_FISH" as const }
    getMovementLayer() { return "water" as const }

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number
    ) {
        super(scene, x, y, altitudeLevel, factionId);
        this.init()
    }

    getMovementLayer(): MovementLayer {
        return "water"
    }
    getDefaultSpritesheet(): SpritesheetConfig {
        return BOMB_FISH_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return BOMB_FISH_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return BOMB_FISH_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return BOMB_FISH_SPRITESHEETS.IDLE.size.height * BOMB_FISH_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return BOMB_FISH_SPRITESHEETS.IDLE.size.width * BOMB_FISH_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return BOMB_FISH_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return BOMB_FISH_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return BOMB_FISH_PROPERTIES.ATTACK_DELAY
    }
    getLaunchFrame(): number {
        return BOMB_FISH_PROPERTIES.PROJECTILE_FRAME
    }
    playIdle(){
        this.play(BOMB_FISH_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(BOMB_FISH_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(BOMB_FISH_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return BOMB_FISH_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return BOMB_FISH_HP_BAR.topDistanceRatio
    }

    launchProjectile(target: Entity){
        const targetX = target.x
        const targetY = target.y
        const a = calculateAlphaByTime(
            this.x, this.y, targetX, targetY,
            Bomb.ACCELERATION_Y, BOMB_FISH_PROPERTIES.PROJECTILE_FLYING_DURATION
        )
        if(a == null) throw new Error("calculateAlphaByTime return null")
        const bomb = new Bomb(this.scene, this, this.factionId);
        bomb.changeToFlyingState(targetX, targetY, a.v, a.alpha, target)
    }
}
