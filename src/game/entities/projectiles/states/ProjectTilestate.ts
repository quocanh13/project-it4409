import { GRAVITY } from "../../../configs/game";
import { Entity } from "../../Entity";
import { Projectile } from "../Projectile";

export interface ProjectileState{
    enter(): void
    update(time?: number, delta?: number): void
    exit(): void
}

export class IdleState implements ProjectileState{
    constructor(
        protected projectile: Projectile
    ){

    }
    enter(): void {
        this.projectile.setVelocity(0, 0)
        this.projectile.setAcceleration(0, 0)
        this.projectile.playIdle()
    }

    update(): void {
    }

    exit(): void {
    }
}

export class FlyingState implements ProjectileState{
    private arrivalScheduled = false

    constructor(
        protected projectile: Projectile,
        protected x: number,
        protected y: number,
        protected v: number,
        protected alpha: number,
        public target?: Entity
    ){
        
    }
    onCollide(target: Entity){
        if(target != this.target) return

    }
    enter(): void {
        this.projectile.playFlying()
        this.projectile.setAccelerationY(GRAVITY)
        this.projectile.setVelocity(Math.cos(this.alpha)*this.v, Math.sin(this.alpha)*this.v)
    }
    update(): void {
        if(Math.abs(this.projectile.x - this.x) <= 4 && Math.abs(this.projectile.y - this.y) <= 4){
            if(this.arrivalScheduled) return
            this.arrivalScheduled = true
            this.projectile.setVelocity(0, 0)
            this.projectile.setAccelerationY(0)
            this.projectile.scene.time.delayedCall(1000, () => {
                this.projectile.destroy();
            });
        } else {
            const angle = Math.atan2(this.projectile.body?.velocity.y!, this.projectile.body?.velocity.x!)
            this.projectile.setRotation(angle);
        }
    }
    exit(): void {
    }
}