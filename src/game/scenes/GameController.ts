import * as Phaser from "phaser"
import { Entity } from "../entities/Entity";
import { Unit } from "../entities/units/Unit";
import { MAX_ZOOM, MIN_ZOOM } from "../configs/game";
import type { GameScene } from "./GameScene";

const ZOOM_STEP = 0.1

export class GameController{
    private selectedEntity?: Entity
    private hpBarEntity?: Entity
    private focus?: Unit

    /** The unit selected last, while it lives: what the camera locks on. */
    getFocus(): { x: number, y: number } | undefined {
        return this.focus?.active ? { x: this.focus.x, y: this.focus.y } : undefined
    }

    constructor(
        private scene: Phaser.Scene
    ){
        this.scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            // The middle button drags the camera.
            if (pointer.middleButtonDown()) return
            this.hideHpBar()
            if (!this.selectedEntity) return;
            if(this.selectedEntity instanceof Unit)
                this.selectedEntity.changeToMoveSate(pointer.worldX, pointer.worldY);
            this.selectedEntity = undefined
        });

        this.scene.input.on(
            'wheel',
            (
                _pointer: Phaser.Input.Pointer,
                _currentlyOver: Phaser.GameObjects.GameObject[],
                _deltaX: number,
                deltaY: number
            ) => this.handleZoom(deltaY)
        )
    }

    private handleZoom(deltaY: number){
        // On a map the camera controller zooms.
        if((this.scene as GameScene).cameraController) return
        const camera = this.scene.cameras.main
        const direction = deltaY > 0 ? -1 : 1
        const zoom = Phaser.Math.Clamp(
            Math.round((camera.zoom + direction * ZOOM_STEP) * 100) / 100,
            MIN_ZOOM,
            MAX_ZOOM
        )
        if(zoom === camera.zoom) return
        camera.setZoom(zoom)
    }

    private hideHpBar(){
        this.hpBarEntity?.hideHpBar()
        this.hpBarEntity = undefined
    }

    handleEntityClick(entity: Entity) {
        if(this.scene.input.activePointer.middleButtonDown()) return
        this.hpBarEntity?.hideHpBar()
        entity.showHpBar()
        this.hpBarEntity = entity

        if(this.selectedEntity === undefined){
            const factionId = (this.scene as GameScene).gameState.factionId
            if(entity instanceof Unit && entity.factionId === factionId){
                this.selectedEntity = entity
                this.focus = entity
            }
            return
        }

        if(this.selectedEntity === entity){
            this.selectedEntity = undefined
            return
        }
        this.selectedEntity.onClick(entity)
        this.selectedEntity = undefined 
    }
}
