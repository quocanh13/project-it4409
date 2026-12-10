import * as Phaser from 'phaser';
import { calculateVxVyByDistanceAndV0 } from "../../../utils/physic";
import { FlyingState, ProjectileState } from "./ProjectTilestate";
import { Entity } from "../../Entity";
import { HexShamanProjectile } from "../HexShamanProjectile";

export class HexShamanProjectileFlyingState extends FlyingState{
    constructor(
        protected projectile: HexShamanProjectile,
        protected x: number,
        protected y: number,
        protected v: number,
    ){
        super(projectile, x, y, v, 0, undefined)
    }

    enter(): void {
        const { vx, vy } = calculateVxVyByDistanceAndV0(
            this.projectile.x,
            this.projectile.y,
            this.x,
            this.y,
            this.v
        )
        this.projectile.playFlying()
        this.projectile.setAcceleration(0, 0)
        this.projectile.setVelocity(vx, vy)
    }
    update(): void {
        const distance = Phaser.Math.Distance.Between(
            this.projectile.x,
            this.projectile.y,
            this.x,
            this.y
        )
        if(distance <= 5)
            this.projectile.changeToExplosionState()
    }
}

export class HexShamanProjectileExplosionState implements ProjectileState{
    constructor(
        protected projectile: HexShamanProjectile
    ){
    }

    enter(): void {
        this.projectile.playExplosion()
        this.projectile.setVelocity(0, 0)
        this.projectile.on(Phaser.Animations.Events.ANIMATION_COMPLETE, ()=>{
            this.projectile.destroy()
        })
    }
    update(time?: number, delta?: number): void {
    }
    exit(): void {
    }
    
}