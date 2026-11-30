import { BuildingProperty } from "../../types/buildings"

export const ARCHERY_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 6,
    CAN_SPAWN: ["ARCHER"]
}
export const BARRACKS_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 10,
    CAN_SPAWN: ["WARRIOR", "LANCER"]
}
export const CASTLE_PROPERTIES: BuildingProperty = {
    MAX_HP: 10000,
    CAPACITY: 0,
    CAN_SPAWN: []
}
export const HOUSE1_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    CAPACITY: 10,
    CAN_SPAWN: ["PAWN"]
}
export const HOUSE2_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    CAPACITY: 10,
    CAN_SPAWN: ["PAWN"]
}
export const HOUSE3_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    CAPACITY: 10,
    CAN_SPAWN: ["PAWN"]
}
export const MONASTERY_PROPERTIES: BuildingProperty = {
    MAX_HP: 3000,
    CAPACITY: 6,
    CAN_SPAWN: ["MONK"]
}
export const TOWER_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 0,
    CAN_SPAWN: []
}
export const CAVE_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 5,
    CAN_SPAWN: ["BEAR", "SNAKE", "SPIDER", "TURTLE", "LIZARD"]
}

export const GOBLIN_HUT_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 8,
    CAN_SPAWN: ["SPEAR_GOBLIN", "PIG_SPEAR_GOBLIN", "TORCH_GOBLIN", "PROJECTILE_HEX_SHAMAN", "SPELL_HEX_SHAMAN", "MINOTAUR", "SKULL"]
}

export const WOODEN_FENCE_PROPERTIES: BuildingProperty = {
    MAX_HP: 1500,
    CAPACITY: 0,
    CAN_SPAWN: []
}

export const FISH_HUT_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 6,
    CAN_SPAWN: ["BOMB_FISH", "HARPOON_SHARK", "PADDLE_SHARK"]
}

export const PIRATE_TOWER_PROPERTIES: BuildingProperty = {
    MAX_HP: 5000,
    CAPACITY: 0,
    CAN_SPAWN: []
}