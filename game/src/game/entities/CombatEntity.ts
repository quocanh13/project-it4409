import * as Phaser from "phaser"
import { Entity } from "./Entity"
import { CALL_FOR_HELP_RANGE } from "../configs/game"
import type { Unit } from "./units/Unit"
import type { GameScene } from "../scenes/GameScene"

export abstract class CombatEntity extends Entity{
    public factionId: number
    public formationTier: number

    /** How urgent it is to attack this now: lower goes first. */
    getPriorityTier(): number {
        return this.formationTier
    }

    callForHelp(ally: CombatEntity, enemy: Unit, range?: number){
        if(!range) range = CALL_FOR_HELP_RANGE
        const gameScene = this.scene as GameScene
        const faction = gameScene.gamePhysics.getFaction(this.factionId)
        for(const obj of faction.units.getChildren()){
            const unit = obj as Unit
            if((unit as CombatEntity) === this) continue
            if(!unit.canHelp(ally, enemy)) continue
            if(Phaser.Math.Distance.Between(ally.x, ally.y, unit.x, unit.y) > range) continue
            unit.helpAlly(ally, enemy)
        }
    }
}
