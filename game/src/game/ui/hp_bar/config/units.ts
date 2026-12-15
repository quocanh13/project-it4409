import { WARRIOR_BASE_SPRITESHEET } from "../../../configs/spritesheets/units/soldiers/warrior"
import { ARCHER_BASE_SPRITESHEET } from "../../../configs/spritesheets/units/soldiers/archer"
import { LANCER_BASE_SPRITESHEET } from "../../../configs/spritesheets/units/soldiers/lancer"
import { MONK_BASE_SPRITESHEET } from "../../../configs/spritesheets/units/soldiers/monk"
import { PAWN_BASE_SPRITESHEET } from "../../../configs/spritesheets/units/soldiers/pawn"
import { BEAR_SPRITESHEETS } from "../../../configs/spritesheets/units/animals/bear"
import { LIZARD_SPRITESHEETS } from "../../../configs/spritesheets/units/animals/lizard"
import { SNAKE_SPRITESHEETS } from "../../../configs/spritesheets/units/animals/snake"
import { SPIDER_SPRITESHEETS } from "../../../configs/spritesheets/units/animals/spider"
import { TURTLE_SPRITESHEETS } from "../../../configs/spritesheets/units/animals/turtle"
import { GNOLL_SPRITESHEETS } from "../../../configs/spritesheets/units/elves/gnoll"
import { GNOME_SPRITESHEETS } from "../../../configs/spritesheets/units/elves/gnome"
import { MINOTAUR_SPRITESHEETS } from "../../../configs/spritesheets/units/elves/minotaur"
import { PANDA_SPRITESHEETS } from "../../../configs/spritesheets/units/animals/panda"
import { SKULL_SPRITESHEETS } from "../../../configs/spritesheets/units/elves/skull"
import { THIEF_SPRITESHEETS } from "../../../configs/spritesheets/units/elves/thief"
import { HARPOON_SHARK_SPRITESHEETS } from "../../../configs/spritesheets/units/fishes/harpoon_shark"
import { BOMB_FISH_SPRITESHEETS } from "../../../configs/spritesheets/units/fishes/bomb_fish"
import { SPEAR_GOBLIN_SPRITESHEETS } from "../../../configs/spritesheets/units/elves/spear_goblin"
import { PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS } from "../../../configs/spritesheets/units/elves/spear_goblin"
import { TORCH_GOBLIN_SPRITESHEETS } from "../../../configs/spritesheets/units/elves/torch_goblin"
import { PROJECTILE_HEX_SHAMAN_SPRITESHEETS } from "../../../configs/spritesheets/units/elves/projectile_hex_shaman"
import { SPELL_HEX_SHAMAN_SPRITESHEETS } from "../../../configs/spritesheets/units/elves/spell_hex_shaman"
import { TROLL_SPRITESHEETS } from "../../../configs/spritesheets/units/enemies/troll"
import { PADDLE_SHARK_SPRITESHEETS } from "../../../configs/spritesheets/units/fishes/paddle_shark"
import { BAT_SPRITESHEETS } from "../../../configs/spritesheets/units/enemies/bat"
import { BEE_SPRITESHEETS } from "../../../configs/spritesheets/units/enemies/bee"
import { IMP_SPRITESHEETS } from "../../../configs/spritesheets/units/enemies/imp"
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

export const GNOLL_HP_BAR: HpBarConfig = {
    scaleX: 1.4*GNOLL_SPRITESHEETS.IDLE.scale,
    scaleY: 2*GNOLL_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const GNOME_HP_BAR: HpBarConfig = {
    scaleX: 1.4*GNOME_SPRITESHEETS.IDLE.scale,
    scaleY: 2*GNOME_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const MINOTAUR_HP_BAR: HpBarConfig = {
    scaleX: 1.8*MINOTAUR_SPRITESHEETS.IDLE.scale,
    scaleY: 2*MINOTAUR_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const PANDA_HP_BAR: HpBarConfig = {
    scaleX: 1.4*PANDA_SPRITESHEETS.IDLE.scale,
    scaleY: 2*PANDA_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const SKULL_HP_BAR: HpBarConfig = {
    scaleX: 1.4*SKULL_SPRITESHEETS.IDLE.scale,
    scaleY: 2*SKULL_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const THIEF_HP_BAR: HpBarConfig = {
    scaleX: 1.4*THIEF_SPRITESHEETS.IDLE.scale,
    scaleY: 2*THIEF_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const HARPOON_SHARK_HP_BAR: HpBarConfig = {
    scaleX: 1.4*HARPOON_SHARK_SPRITESHEETS.IDLE.scale,
    scaleY: 2*HARPOON_SHARK_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const BOMB_FISH_HP_BAR: HpBarConfig = {
    scaleX: 1.4*BOMB_FISH_SPRITESHEETS.IDLE.scale,
    scaleY: 2*BOMB_FISH_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const SPEAR_GOBLIN_HP_BAR: HpBarConfig = {
    scaleX: 1.4*SPEAR_GOBLIN_SPRITESHEETS.IDLE.scale,
    scaleY: 2*SPEAR_GOBLIN_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const PIG_SPEAR_GOBLIN_HP_BAR: HpBarConfig = {
    scaleX: 1.4*PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS.IDLE.scale,
    scaleY: 2*PIG_RIDER_SPEAR_GOBLIN_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const TORCH_GOBLIN_HP_BAR: HpBarConfig = {
    scaleX: 1.4*TORCH_GOBLIN_SPRITESHEETS.IDLE.scale,
    scaleY: 2*TORCH_GOBLIN_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const PROJECTILE_HEX_SHAMAN_HP_BAR: HpBarConfig = {
    scaleX: 1.4*PROJECTILE_HEX_SHAMAN_SPRITESHEETS.IDLE.scale,
    scaleY: 2*PROJECTILE_HEX_SHAMAN_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const SPELL_HEX_SHAMAN_HP_BAR: HpBarConfig = {
    scaleX: 1.4*SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE.scale,
    scaleY: 2*SPELL_HEX_SHAMAN_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const TROLL_HP_BAR: HpBarConfig = {
    scaleX: 1.8*TROLL_SPRITESHEETS.IDLE.scale,
    scaleY: 2.5*TROLL_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.7
}

export const PADDLE_SHARK_HP_BAR: HpBarConfig = {
    scaleX: 1.4*PADDLE_SHARK_SPRITESHEETS.IDLE.scale,
    scaleY: 2*PADDLE_SHARK_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const BAT_HP_BAR: HpBarConfig = {
    scaleX: 1.4*BAT_SPRITESHEETS.IDLE.scale,
    scaleY: 2*BAT_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const BEE_HP_BAR: HpBarConfig = {
    scaleX: 1.4*BEE_SPRITESHEETS.IDLE.scale,
    scaleY: 2*BEE_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}

export const IMP_HP_BAR: HpBarConfig = {
    scaleX: 1.4*IMP_SPRITESHEETS.IDLE.scale,
    scaleY: 2*IMP_SPRITESHEETS.IDLE.scale,
    topDistanceRatio: 0.8
}
