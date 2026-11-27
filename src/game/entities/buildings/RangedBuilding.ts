import { OnRangedBuildingPostion } from "../../types/buildings";
import { Building } from "./Building";

export abstract class RangedBuilding extends Building{
    protected abstract availablePositions: OnRangedBuildingPostion[]

    canGetOnTower(): boolean{
        return this.availablePositions.length > 0
    }

    returnPosition(position: OnRangedBuildingPostion){
        this.availablePositions.push(position)
    }

    getOnRangedBuilding(): OnRangedBuildingPostion | undefined {
        if(this.availablePositions.length == 0) return undefined
        const position = this.availablePositions[this.availablePositions.length - 1]
        this.availablePositions = this.availablePositions.slice(0, -1)
        return position
    }
}