import {
    BUILDINGS_SPRITESHEETS,
    CAVE_SPRITESHEET,
    FISH_HUT_SPRITESHEET,
    GOBLIN_HUT_SPRITESHEET,
    PIRATE_TOWER_GROUND_SPRITESHEET,
    WOODEN_FENCE_SPRITESHEET
} from "../../../configs/spritesheets/buildings"
import { HpBarConfig } from "../../../types/hp_bar"

export const ARCHERY_HP_BAR: HpBarConfig = {
    scaleX: 3*BUILDINGS_SPRITESHEETS.BLACK.ARCHERY.scale,
    scaleY: 1.6*BUILDINGS_SPRITESHEETS.BLACK.ARCHERY.scale,
    topDistanceRatio: 0.4
}

export const BARRACKS_HP_BAR: HpBarConfig = {
    scaleX: 3*BUILDINGS_SPRITESHEETS.BLACK.BARRACKS.scale,
    scaleY: 1.4*BUILDINGS_SPRITESHEETS.BLACK.BARRACKS.scale,
    topDistanceRatio: 0.4
}

export const CASTLE_HP_BAR: HpBarConfig = {
    scaleX: 6*BUILDINGS_SPRITESHEETS.BLACK.CASTLE.scale,
    scaleY: 1.2*BUILDINGS_SPRITESHEETS.BLACK.CASTLE.scale,
    topDistanceRatio: 0.5
}

export const CAVE_HP_BAR: HpBarConfig = {
    scaleX: 2.5*CAVE_SPRITESHEET.scale,
    scaleY: 1.4*CAVE_SPRITESHEET.scale,
    topDistanceRatio: 0.5
}

export const HOUSE1_HP_BAR: HpBarConfig = {
    scaleX: 1.8*BUILDINGS_SPRITESHEETS.BLACK.HOUSE1.scale,
    scaleY: 1.6*BUILDINGS_SPRITESHEETS.BLACK.HOUSE1.scale,
    topDistanceRatio: 0.55
}

export const HOUSE2_HP_BAR: HpBarConfig = {
    scaleX: 1.8*BUILDINGS_SPRITESHEETS.BLACK.HOUSE2.scale,
    scaleY: 1.6*BUILDINGS_SPRITESHEETS.BLACK.HOUSE2.scale,
    topDistanceRatio: 0.55
}

export const HOUSE3_HP_BAR: HpBarConfig = {
    scaleX: 1.8*BUILDINGS_SPRITESHEETS.BLACK.HOUSE3.scale,
    scaleY: 1.6*BUILDINGS_SPRITESHEETS.BLACK.HOUSE3.scale,
    topDistanceRatio: 0.55
}

export const MONASTERY_HP_BAR: HpBarConfig = {
    scaleX: 2.5*BUILDINGS_SPRITESHEETS.BLACK.MONASTERY.scale,
    scaleY: 1.6*BUILDINGS_SPRITESHEETS.BLACK.MONASTERY.scale,
    topDistanceRatio: 0.5
}

export const TOWER_HP_BAR: HpBarConfig = {
    scaleX: 2*BUILDINGS_SPRITESHEETS.BLACK.TOWER.scale,
    scaleY: 1.4*BUILDINGS_SPRITESHEETS.BLACK.TOWER.scale,
    topDistanceRatio: 0.55
}

export const GOBLIN_HUT_HP_BAR: HpBarConfig = {
    scaleX: 3*GOBLIN_HUT_SPRITESHEET.scale,
    scaleY: 1.4*GOBLIN_HUT_SPRITESHEET.scale,
    topDistanceRatio: 0.45
}

export const WOODEN_FENCE_HP_BAR: HpBarConfig = {
    scaleX: 1.2*WOODEN_FENCE_SPRITESHEET.scale,
    scaleY: 1*WOODEN_FENCE_SPRITESHEET.scale,
    topDistanceRatio: 0.5
}

export const FISH_HUT_HP_BAR: HpBarConfig = {
    scaleX: 3*FISH_HUT_SPRITESHEET.scale,
    scaleY: 1.4*FISH_HUT_SPRITESHEET.scale,
    topDistanceRatio: 0.45
}

export const PIRATE_TOWER_HP_BAR: HpBarConfig = {
    scaleX: 2.2*PIRATE_TOWER_GROUND_SPRITESHEET.scale,
    scaleY: 1.4*PIRATE_TOWER_GROUND_SPRITESHEET.scale,
    topDistanceRatio: 0.4
}
