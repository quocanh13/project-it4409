import * as Phaser from 'phaser';
import { calculateVxVyByDistanceAndV0 } from "../../../utils/physic";
import { Projectile } from "../Projectile";
import { FlyingState } from "./ProjectTilestate";
import { GnollBone } from '../GnollBone';

export class GnollBoneFlyingState extends FlyingState{
    private isForward = true

    constructor(
        protected projectile: GnollBone,
        protected x: number,
        protected y: number,
        protected v: number,
        protected maxDistance: number,
    ){
        super(projectile, x, y, v, 0)
    }

    enter(): void {
        const {vx, vy} = calculateVxVyByDistanceAndV0(
            this.projectile.shooter.x,
            this.projectile.shooter.y,
            this.x,
            this.y,
            this.v
        )
        this.projectile.playFlying()
        this.projectile.setAccelerationY(0)
        this.projectile.setVelocity(vx, vy)
    }
    update(): void {
        const x0 = this.projectile.shooter.x
        const y0 = this.projectile.shooter.y
        const x1 = this.projectile.x
        const y1 = this.projectile.y
        const d = Phaser.Math.Distance.Between(x0, y0, x1, y1)
        if(this.isForward){
            if(d >= this.maxDistance){
                this.isForward = false
                this.projectile.resetCollidedTargets()
            }
        } else {
            if(d <= 5) return this.projectile.destroy()
            const {vx, vy} = calculateVxVyByDistanceAndV0(x1, y1, x0, y0, this.v)
            this.projectile.setVelocity(vx, vy)
        }
    }
}