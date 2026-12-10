import * as Phaser from 'phaser';
import { HARPOON_SHARK_SPRITESHEETS } from '../../../configs/spritesheets/units/fishes/harpoon_shark';
import { HARPOON_SHARK_ANIMATIONS } from '../../../configs/animations/units/harpoon_shark';
import { HARPOON_SHARK_PROPERTIES } from '../../../configs/properties/units';
import { Entity } from '../../Entity';
import { Harpoon } from '../../projectiles/Harpoon';
import { calculateAlphaByTime } from '../../../utils/physic';
import { HARPOON_SHARK_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { RangedUnit } from '../RangedUnit';
import { MovementLayer } from '../../../terrains/GameMap';

export class HarpoonShark extends RangedUnit {
    protected hp = HARPOON_SHARK_PROPERTIES.MAX_HP
    formationTier = HARPOON_SHARK_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "HARPOON_SHARK" as const }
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
        return HARPOON_SHARK_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return HARPOON_SHARK_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return HARPOON_SHARK_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return HARPOON_SHARK_SPRITESHEETS.IDLE.size.height * HARPOON_SHARK_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return HARPOON_SHARK_SPRITESHEETS.IDLE.size.width * HARPOON_SHARK_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return HARPOON_SHARK_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return HARPOON_SHARK_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return HARPOON_SHARK_PROPERTIES.ATTACK_DELAY
    }
    getLaunchFrame(): number {
        return HARPOON_SHARK_PROPERTIES.PROJECTILE_FRAME
    }
    playIdle(){
        this.play(HARPOON_SHARK_ANIMATIONS.IDLE.key, true)
    }
    playMove(){
        this.play(HARPOON_SHARK_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(){
        this.play(HARPOON_SHARK_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return HARPOON_SHARK_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return HARPOON_SHARK_HP_BAR.topDistanceRatio
    }

    launchProjectile(target: Entity){
        const targetX = target.x
        const targetY = target.y
        const a = calculateAlphaByTime(
            this.x, this.y, targetX, targetY,
            Harpoon.ACCELERATION_Y, HARPOON_SHARK_PROPERTIES.PROJECTILE_FLYING_DURATION
        )
        if(a == null) throw new Error("calculateAlphaByTime return null")
        const harpoon = new Harpoon(this.scene, this, this.factionId)
        harpoon.changeToFlyingState(targetX, targetY, a.v, a.alpha, target)
    }
}
