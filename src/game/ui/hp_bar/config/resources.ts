import { GOLD_STONE_SIZE } from "../../../configs/spritesheets/resources/gold_stone"
import { TREE_SPRITESHEETS } from "../../../configs/spritesheets/resources/tree"
import { SHEEP_IDLE_SPRITESHEET } from "../../../configs/spritesheets/resources/sheep"
import { PIG_IDLE_SPRITESHEET } from "../../../configs/spritesheets/resources/pig"
import { HpBarConfig } from "../../../types/hp_bar"

const GOLD_HP_BAR_BASE = [
    {scaleX: 0.4, scaleY: 1, topDistanceRatio: 1.0},
    {scaleX: 0.5, scaleY: 0.6, topDistanceRatio: 1.0},
    {scaleX: 0.5, scaleY: 0.5, topDistanceRatio: 1.3},
    {scaleX: 0.7, scaleY: 0.4, topDistanceRatio: 1.3},
    {scaleX: 0.7, scaleY: 0.4, topDistanceRatio: 0.7},
    {scaleX: 1, scaleY: 0.4, topDistanceRatio: 0.7},
]

export const TREE_HP_BAR: HpBarConfig[] = TREE_SPRITESHEETS.map((spritesheet) => ({
    scaleX: 1.6*spritesheet.scale,
    scaleY: 2*spritesheet.scale,
    topDistanceRatio: 0.55
}))

export const SHEEP_HP_BAR: HpBarConfig = {
    scaleX: 1.6*SHEEP_IDLE_SPRITESHEET.scale,
    scaleY: 2*SHEEP_IDLE_SPRITESHEET.scale,
    topDistanceRatio: 0.9
}

export const PIG_HP_BAR: HpBarConfig = {
    scaleX: 1.6*PIG_IDLE_SPRITESHEET.scale,
    scaleY: 2*PIG_IDLE_SPRITESHEET.scale,
    topDistanceRatio: 0.9
}

export const GOLD_HP_BAR: HpBarConfig[] = GOLD_STONE_SIZE.map((stone, index) => ({
    scaleX: 1.6*stone.scale*GOLD_HP_BAR_BASE[index].scaleX,
    scaleY: 2*stone.scale*GOLD_HP_BAR_BASE[index].scaleY,
    topDistanceRatio: GOLD_HP_BAR_BASE[index].topDistanceRatio
}))
