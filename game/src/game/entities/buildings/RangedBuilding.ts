import { OnRangedBuildingPostion } from "../../types/buildings";
import { Building } from "./Building";
import type { RangedUnit } from "../units/RangedUnit";

export abstract class RangedBuilding extends Building{
    protected abstract availablePositions: OnRangedBuildingPostion[]
    private unitsOnBuilding: RangedUnit[] = []

    addUnit(unit: RangedUnit): void {
        if(!this.unitsOnBuilding.includes(unit))
            this.unitsOnBuilding.push(unit)
    }

    removeUnit(unit: RangedUnit): void {
        this.unitsOnBuilding = this.unitsOnBuilding.filter(occupant => occupant !== unit)
    }

    /** Units that attack the units on it attack the building instead, so it counts as the most urgent of them. */
    getPriorityTier(): number {
        return Math.min(this.formationTier, ...this.unitsOnBuilding.map(unit => unit.formationTier))
    }

    canGetOnTower(): boolean{
        return this.availablePositions.length > 0
    }

    returnPosition(position: OnRangedBuildingPostion){
        this.availablePositions.push(position)
    }

    getOnRangedBuilding(): OnRangedBuildingPostion | undefined {
        if(!this.isBuilt() || this.availablePositions.length == 0) return undefined
        const position = this.availablePositions[this.availablePositions.length - 1]
        this.availablePositions = this.availablePositions.slice(0, -1)
        return position
    }

    destroy(fromScene?: boolean): void {
        for(const unit of [...this.unitsOnBuilding])
            if(unit.active) unit.destroy()
        this.unitsOnBuilding = []
        super.destroy(fromScene)
    }
}