import * as Phaser from 'phaser'
import { TORCH_GOBLIN_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/torch_goblin'
import { TORCH_GOBLIN_ANIMATIONS } from '../../../configs/animations/units/elves/torch_goblin'
import { TORCH_GOBLIN_PROPERTIES } from '../../../configs/properties/units'
import { TORCH_GOBLIN_HP_BAR } from '../../../ui/hp_bar/config/units'
import { SpritesheetConfig } from '../../../types/configs'
import { MeleeUnit } from '../MeleeUnit';

export class TorchGoblin extends MeleeUnit {
    protected hp = TORCH_GOBLIN_PROPERTIES.MAX_HP
    formationTier = TORCH_GOBLIN_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "TORCH_GOBLIN" as const }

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

    getDefaultSpritesheet(): SpritesheetConfig {
        return TORCH_GOBLIN_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return TORCH_GOBLIN_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return TORCH_GOBLIN_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return TORCH_GOBLIN_SPRITESHEETS.IDLE.size.height * TORCH_GOBLIN_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return TORCH_GOBLIN_SPRITESHEETS.IDLE.size.width * TORCH_GOBLIN_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return TORCH_GOBLIN_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return TORCH_GOBLIN_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return TORCH_GOBLIN_PROPERTIES.ATTACK_DELAY
    }
    playIdle(): void {
        this.play(TORCH_GOBLIN_ANIMATIONS.IDLE.key, true)
    }
    playMove(): void {
        this.play(TORCH_GOBLIN_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(): void {
        this.play(TORCH_GOBLIN_ANIMATIONS.ATTACK.key, true)
    }
    protected getHpBarScale() {
        return TORCH_GOBLIN_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return TORCH_GOBLIN_HP_BAR.topDistanceRatio
    }
}
