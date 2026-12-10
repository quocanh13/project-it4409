import * as Phaser from 'phaser'
import { PADDLE_SHARK_SPRITESHEETS } from '../../../configs/spritesheets/units/fishes/paddle_shark'
import { PADDLE_SHARK_ANIMATIONS } from '../../../configs/animations/units/paddle_shark'
import { PADDLE_SHARK_PROPERTIES } from '../../../configs/properties/units'
import { PADDLE_SHARK_HP_BAR } from '../../../ui/hp_bar/config/units'
import { SpritesheetConfig } from '../../../types/configs'
import { MeleeUnit } from '../MeleeUnit';
import { MovementLayer } from '../../../terrains/GameMap';

export class PaddleShark extends MeleeUnit {
    protected hp = PADDLE_SHARK_PROPERTIES.MAX_HP
    formationTier = PADDLE_SHARK_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "PADDLE_SHARK" as const }
    getMovementLayer() { return "water" as const }

    constructor(
        scene: Phaser.Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number
    ) {
        super(scene, x, y, altitudeLevel, factionId)
        this.init()
    }

    getMovementLayer(): MovementLayer {
        return "water"
    }
    getDefaultSpritesheet(): SpritesheetConfig {
        return PADDLE_SHARK_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return PADDLE_SHARK_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return PADDLE_SHARK_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return PADDLE_SHARK_SPRITESHEETS.IDLE.size.height * PADDLE_SHARK_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return PADDLE_SHARK_SPRITESHEETS.IDLE.size.width * PADDLE_SHARK_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return PADDLE_SHARK_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return PADDLE_SHARK_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return PADDLE_SHARK_PROPERTIES.ATTACK_DELAY
    }
    playIdle(): void {
        this.play(PADDLE_SHARK_ANIMATIONS.IDLE.key, true)
    }
    playMove(): void {
        this.play(PADDLE_SHARK_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(): void {
        this.play(PADDLE_SHARK_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return PADDLE_SHARK_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return PADDLE_SHARK_HP_BAR.topDistanceRatio
    }
}
