import { Physics, Scene } from 'phaser';
import { BUILDING_PROPERTIES } from '../../configs/properties/building';
import { BUILDINGS_SPRITESHEETS } from '../../configs/spritesheets/buildings';
import { BuildingColor } from '../../types/buildings';


export class Castle extends Physics.Arcade.Sprite {
    protected hp = BUILDING_PROPERTIES.CASTLE.hp
    protected color!: BuildingColor
    constructor(
        scene: Scene, 
        x: number, 
        y: number,
        color: BuildingColor
    ) {
        const spritesheet = BUILDINGS_SPRITESHEETS[color].CASTLE
        super(scene, x, y, spritesheet.key);
        scene.add.existing(this);
        scene.physics.add.existing(this);
        
        this.color = color
        this.setSize(spritesheet.size.width, spritesheet.size.height)
        this.setScale(spritesheet.scale)
    }
}
