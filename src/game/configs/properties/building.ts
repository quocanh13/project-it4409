import { BuildingProperty } from "../../types/buildings"

export const ARCHERY_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 6,
    CAN_SPAWN: ["ARCHER", "GNOLL", "PROJECTILE_HEX_SHAMAN"],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}
export const BARRACKS_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 10,
    CAN_SPAWN: ["WARRIOR", "LANCER", "GNOME", "THIEF", "MINOTAUR"],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}
export const CASTLE_PROPERTIES: BuildingProperty = {
    MAX_HP: 10000,
    CAPACITY: 0,
    CAN_SPAWN: [],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}
export const HOUSE1_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    CAPACITY: 10,
    CAN_SPAWN: ["PAWN"],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}
export const HOUSE2_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    CAPACITY: 10,
    CAN_SPAWN: ["PAWN"],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}
export const HOUSE3_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    CAPACITY: 10,
    CAN_SPAWN: ["PAWN"],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}
export const MONASTERY_PROPERTIES: BuildingProperty = {
    MAX_HP: 3000,
    CAPACITY: 6,
    CAN_SPAWN: ["MONK", "SPELL_HEX_SHAMAN"],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}
export const TOWER_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 0,
    CAN_SPAWN: [],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}
export const CAVE_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 5,
    CAN_SPAWN: ["BEAR", "SNAKE", "SPIDER", "TURTLE", "LIZARD", "PANDA"],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const GOBLIN_HUT_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 8,
    CAN_SPAWN: ["SPEAR_GOBLIN", "PIG_SPEAR_GOBLIN", "TORCH_GOBLIN", "TROLL", "SKULL"],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const WOODEN_FENCE_PROPERTIES: BuildingProperty = {
    MAX_HP: 1500,
    CAPACITY: 0,
    CAN_SPAWN: [],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const FISH_HUT_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 6,
    CAN_SPAWN: ["BOMB_FISH", "HARPOON_SHARK", "PADDLE_SHARK"],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const PIRATE_TOWER_PROPERTIES: BuildingProperty = {
    MAX_HP: 5000,
    CAPACITY: 0,
    CAN_SPAWN: [],
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}