import { WARRIOR_BASE_SPRITESHEET } from "../../../configs/spritesheets/units/warrior"
import { ARCHER_BASE_SPRITESHEET } from "../../../configs/spritesheets/units/archer"
import { LANCER_BASE_SPRITESHEET } from "../../../configs/spritesheets/units/lancer"
import { MONK_BASE_SPRITESHEET } from "../../../configs/spritesheets/units/monk"
import { PAWN_BASE_SPRITESHEET } from "../../../configs/spritesheets/units/pawn"
import { BEAR_SPRITESHEETS } from "../../../configs/spritesheets/units/bear"
import { LIZARD_SPRITESHEETS } from "../../../configs/spritesheets/units/lizard"
import { SNAKE_SPRITESHEETS } from "../../../configs/spritesheets/units/snake"
import { SPIDER_SPRITESHEETS } from "../../../configs/spritesheets/units/spider"
import { TURTLE_SPRITESHEETS } from "../../../configs/spritesheets/units/turtle"
import { HpBarConfig } from "../../../types/hp_bar"

export const WARRIOR_HP_BAR: HpBarConfig = {
    scaleX: 1.4*WARRIOR_BASE_SPRITESHEET.scale,
    scaleY: 2*WARRIOR_BASE_SPRITESHEET.scale,
    topDistanceRatio: 0.8
}

export const ARCHER_HP_BAR: HpBarConfig = {
    scaleX: 1.4*ARCHER_BASE_SPRITESHEET.scale,
    scaleY: 2*ARCHER_BASE_SPRITESHEET.scale,
    topDistanceRatio: 0.8
}

export const LANCER_HP_BAR: HpBarConfig = {
    scaleX: 1.4*LANCER_BASE_SPRITESHEET.scale,
    scaleY: 2*LANCER_BASE_SPRITESHEET.scale,
    topDistanceRatio: 0.8
}

export const MONK_HP_BAR: HpBarConfig = {
    scaleX: 1.4*MONK_BASE_SPRITESHEET.scale,
    scaleY: 2*MONK_BASE_SPRITESHEET.scale,
    topDistanceRatio: 0.8
}

export const PAWN_HP_BAR: HpBarConfig = {
    scaleX: 1.4*PAWN_BASE_SPRITESHEET.scale,
    scaleY: 2*PAWN_BASE_SPRITESHEET.scale,
    topDistanceRatio: 0.8
}

export const BEAR_HP_BAR: HpBarConfig = {
    scaleX: 1.4*BEAR_SPRITESHEETS.IDLE.scale,
    scaleY: 2*BEAR_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const LIZARD_HP_BAR: HpBarConfig = {
    scaleX: 1.4*LIZARD_SPRITESHEETS.IDLE.scale,
    scaleY: 2*LIZARD_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const SNAKE_HP_BAR: HpBarConfig = {
    scaleX: 1.4*SNAKE_SPRITESHEETS.IDLE.scale,
    scaleY: 2*SNAKE_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const SPIDER_HP_BAR: HpBarConfig = {
    scaleX: 1.4*SPIDER_SPRITESHEETS.IDLE.scale,
    scaleY: 2*SPIDER_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const TURTLE_HP_BAR: HpBarConfig = {
    scaleX: 1.4*TURTLE_SPRITESHEETS.IDLE.scale,
    scaleY: 2*TURTLE_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}
