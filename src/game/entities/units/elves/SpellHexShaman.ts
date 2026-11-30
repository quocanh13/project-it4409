import * as Phaser from 'phaser';
import { SPELL_HEX_SHAMAN_SPRITESHEETS } from '../../../configs/spritesheets/units/elves/spell_hex_shaman';
import { SPELL_HEX_SHAMAN_ANIMATIONS } from '../../../configs/animations/units/elves/spell_hex_shaman';
import { SPELL_HEX_SHAMAN_PROPERTIES } from '../../../configs/properties/units';
import { SPELL_HEX_SHAMAN_HP_BAR } from '../../../ui/hp_bar/config/units';
import { SpritesheetConfig } from '../../../types/configs';
import { Entity } from '../../Entity';
import { CombatEntity } from '../../CombatEntity';
import { Building } from '../../buildings/Building';
import { GameScene } from '../../../scenes/GameScene';
import { RangedUnit } from '../RangedUnit';
import { Unit } from '../Unit';
import { SpellHexShamanExplosion } from '../../../effects/SpellHexShamanExplosion';
import { selectRandomSubset } from '../../../utils/random';

export class SpellHexShaman extends RangedUnit {
    protected hp = SPELL_HEX_SHAMAN_PROPERTIES.MAX_HP
    formationTier = SPELL_HEX_SHAMAN_PROPERTIES.FORMATION_TIER
    getUnitType(){ return "SPELL_HEX_SHAMAN" as const }

    private attackEffects: { target: Entity, effect: SpellHexShamanExplosion }[] = []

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
        if(!(target instanceof CombatEntity)) return
        const candidates = this.getValidAttackTargets(target)
        const targets = this.selectPriorityAttackTargets(candidates)
        for(const attackTarget of targets){
            const effect = new SpellHexShamanExplosion(this.scene, attackTarget, this)
            this.attackEffects.push({ target: attackTarget, effect })
        }
    }
    update(): void {
        super.update()
        this.attackEffects = this.attackEffects.filter(({ target, effect }) => {
            if(!effect.active) return false
            effect.setPosition(target.x, target.y)
            return true
        })
    }

    private getValidAttackTargets(primaryTarget: CombatEntity): CombatEntity[] {
        const faction = (this.scene as GameScene).gamePhysics.getFaction(primaryTarget.factionId)
        const targets = faction.entities.getChildren().filter(
            (entity): entity is CombatEntity =>
                entity instanceof CombatEntity &&
                entity.factionId === primaryTarget.factionId &&
                !this.isAlly(entity) &&
                this.isValidTarget(entity) &&
                this.isTargetInRange(entity)
        )
        if(
            !targets.includes(primaryTarget) &&
            !this.isAlly(primaryTarget) &&
            this.isValidTarget(primaryTarget) &&
            this.isTargetInRange(primaryTarget)
        )
            targets.push(primaryTarget)
        return targets
    }

    private selectPriorityAttackTargets(candidates: CombatEntity[]): CombatEntity[] {
        const maxTargets = SPELL_HEX_SHAMAN_PROPERTIES.MAX_NUM_TARGET
        const selected: CombatEntity[] = []
        const units = candidates
            .filter((target): target is Unit => target instanceof Unit)
            .sort((a, b) => a.formationTier - b.formationTier)

        for(let i = 0; i < units.length && selected.length < maxTargets;){
            let end = i + 1
            while(end < units.length && units[end].formationTier === units[i].formationTier)
                end++

            selected.push(
                ...selectRandomSubset(units.slice(i, end), maxTargets - selected.length)
            )
            i = end
        }

        if(selected.length < maxTargets){
            const buildings = candidates.filter(
                (target): target is Building => target instanceof Building
            )
            selected.push(
                ...selectRandomSubset(buildings, maxTargets - selected.length)
            )
        }
        return selected
    }
}
