import * as Phaser from "phaser"
import { Entity } from "../entities/Entity";
import { Unit } from "../entities/units/Unit";
import { Monk } from "../entities/units/soldiers/Monk";

export class GameController{
    private selectedEntity?: Entity
    private hpBarEntity?: Entity

    constructor(
        private scene: Phaser.Scene
    ){
        this.scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            // The right button gives orders to the units selected with the army tester (src/game/debug).
            if (pointer.rightButtonDown()) return
            this.hideHpBar()
            if (!this.selectedEntity) return;
            if(this.selectedEntity instanceof Unit)
                this.selectedEntity.changeToMoveSate(pointer.worldX, pointer.worldY);
            this.selectedEntity = undefined
        });
    }

    private hideHpBar(){
        this.hpBarEntity?.hideHpBar()
        this.hpBarEntity = undefined
    }

    handleEntityClick(entity: Entity) {
        this.hpBarEntity?.hideHpBar()
        entity.showHpBar()
        this.hpBarEntity = entity

        if(this.selectedEntity === undefined){
            this.selectedEntity = entity
            return
        }

        if(this.selectedEntity === entity){
            this.selectedEntity = undefined
            return
        }
        if(this.selectedEntity instanceof Unit)
            this.selectedEntity.changeToUseAbilityState(entity, true, true)
        this.selectedEntity = undefined
    }
}