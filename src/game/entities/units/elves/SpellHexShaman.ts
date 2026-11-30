import * as Phaser from 'phaser';
import { SPELL_HEX_SHAMAN_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/spell_hex_shaman';
import { SPELL_HEX_SHAMAN_ANIMATIONS } from '../../../configs/animations/units/elves/spell_hex_shaman';
import { SPELL_HEX_SHAMAN_PROPERTIES } from '../../../configs/properties/units';
import { SPELL_HEX_SHAMAN_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { Entity } from '../../Entity';
import { RangedUnit } from '../RangedUnit';
import { SpellHexShamanExplosion } from '../../../effects/SpellHexShamanExplosion';

export class SpellHexShaman extends RangedUnit {
    protected hp = SPELL_HEX_SHAMAN_PROPERTIES.MAX_HP
    formationTier = SPELL_HEX_SHAMAN_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "SPELL_HEX_SHAMAN" as const }

    private attackTarget?: Entity
    private attackEffect?: SpellHexShamanExplosion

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

    getDefaultSpritesheet(): SpritesheetConfig {
        return SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE
    }
    getDamage(): number {
        return SPELL_HEX_SHAMAN_PROPERTIES.DAMAGE
    }
    getMaxHp(): number {
        return SPELL_HEX_SHAMAN_PROPERTIES.MAX_HP
    }
    getHeight(): number {
        return SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE.size.height * SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE.scale
    }
    getWidth(): number {
        return SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE.size.width * SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE.scale
    }
    getUseAbilityRange(): number {
        return SPELL_HEX_SHAMAN_PROPERTIES.ATTACK_RANGE
    }
    getSpeed(): number {
        return SPELL_HEX_SHAMAN_PROPERTIES.SPEED
    }
    getUseAbilityDelay(): number {
        return SPELL_HEX_SHAMAN_PROPERTIES.ATTACK_DELAY
    }
    getLaunchFrame(): number {
        return 5
    }
    playIdle(): void {
        this.play(SPELL_HEX_SHAMAN_ANIMATIONS.IDLE.key, true)
    }
    playMove(): void {
        this.play(SPELL_HEX_SHAMAN_ANIMATIONS.RUN.key, true)
    }
    playUseAbility(): void {
        this.play(SPELL_HEX_SHAMAN_ANIMATIONS.TRANSFORMATION_SPELL.key)
    }
    protected getHpBarScale() {
        return SPELL_HEX_SHAMAN_HP_BAR
    }
    protected getHpBarTopDistanceRatio(): number {
        return SPELL_HEX_SHAMAN_HP_BAR.topDistanceRatio
    }

    launchProjectile(target: Entity): void {
        this.attackTarget = target
        this.attackEffect?.destroy()
        this.attackEffect = new SpellHexShamanExplosion(
            this.scene,
            target.x,
            target.y,
            target.getWidth(),
            target.getHeight()
        )
        target.takeDamage(this)
    }
    update(): void {
        super.update()
        if(!this.attackEffect) return
        if(!this.attackEffect.active){
            this.attackEffect = undefined
            this.attackTarget = undefined
            return
        }
        if(this.attackTarget)
            this.attackEffect.setPosition(this.attackTarget.x, this.attackTarget.y)
    }
}
