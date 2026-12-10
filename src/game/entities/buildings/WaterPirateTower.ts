import { Scene } from 'phaser';
import { PIRATE_TOWER_PROPERTIES } from '../../configs/properties/building';
import { PIRATE_TOWER_WATER_SPRITESHEET } from '../../configs/spritesheets/buildings';
import { PIRATE_TOWER_WATER_ANIMATION } from '../../configs/animations/buildings';
import { OnRangedBuildingPostion } from '../../types/buildings';
import { PIRATE_TOWER_HP_BAR } from '../../ui/hp_bar/config/buildings';
import { SpritesheetConfig } from '../../types/configs';
import { UnitType } from '../../types/units';
import { RangedBuilding } from './RangedBuilding';

export class WaterPirateTower extends RangedBuilding {
    protected availablePositions: OnRangedBuildingPostion[];

    constructor(
        scene: Scene,
        x: number,
        y: number,
        altitudeLevel: number,
        factionId: number
    ) {
        super(scene, x, y, altitudeLevel, factionId)
        this.init()
        this.availablePositions = [
            {
                position: 1,
                x: this.x - this.body!.halfWidth/4,
                y: this.y - this.body!.halfHeight/2,
                depth: this.depth + 1
            },
            {
                position: 2,
                x: this.x + this.body!.halfWidth/4,
                y: this.y - this.body!.halfHeight/2,
                depth: this.depth + 2
            },
            {
                position: 3,
                x: this.x + this.body!.halfWidth/4,
                y: this.y - this.body!.halfHeight/4,
                depth: this.depth + 3
            },
            {
                position: 4,
                x: this.x - this.body!.halfWidth/4,
                y: this.y - this.body!.halfHeight/4,
                depth: this.depth + 4
            }
        ]
    }

    getDefaultSpritesheet(): SpritesheetConfig {
        return PIRATE_TOWER_WATER_SPRITESHEET
    }
    getHeight(): number {
        return PIRATE_TOWER_WATER_SPRITESHEET.size.height * PIRATE_TOWER_WATER_SPRITESHEET.scale
    }
    getWidth(): number {
        return PIRATE_TOWER_WATER_SPRITESHEET.size.width * PIRATE_TOWER_WATER_SPRITESHEET.scale
    }
    getMaxHp(): number {
        return PIRATE_TOWER_PROPERTIES.MAX_HP
    }
    getHpBarTopDistanceRatio(): number {
        return PIRATE_TOWER_HP_BAR.topDistanceRatio
    }
    protected getHpBarScale() {
        return PIRATE_TOWER_HP_BAR
    }
    playIdle(): void {
        this.play(PIRATE_TOWER_WATER_ANIMATION.key, true)
    }

    update(): void {}
    spawnUnit(_unitType: UnitType): void {}
}
