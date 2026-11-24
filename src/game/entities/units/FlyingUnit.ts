import { Entity } from "../Entity";
import { MeleeUnit } from "./MeleeUnit";

export abstract class FlyingUnit extends MeleeUnit{
    protected canAttackAtAltitude(target: Entity): boolean{
        return target.altitudeLevel <= this.altitudeLevel
    }
}
