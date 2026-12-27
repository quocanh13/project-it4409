import { BuildingProperty } from "../../types/buildings"

export const ARCHERY_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 6,
    CAN_SPAWN: ["ARCHER", "GNOLL", "PROJECTILE_HEX_SHAMAN"],
    GOLD: 30,
    MEAT: 0,
    WOOD: 100,
    BUILD_TIME: 15,
    QUEUE_LIMIT: 5
}
export const BARRACKS_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 10,
    CAN_SPAWN: ["WARRIOR", "LANCER", "GNOME", "THIEF", "MINOTAUR"],
    GOLD: 50,
    MEAT: 0,
    WOOD: 100,
    BUILD_TIME: 15,
    QUEUE_LIMIT: 5
}
export const CASTLE_PROPERTIES: BuildingProperty = {
    MAX_HP: 10000,
    CAPACITY: 0,
    CAN_SPAWN: [],
    GOLD: 250,
    MEAT: 100,
    WOOD: 300,
    BUILD_TIME: 45,
    QUEUE_LIMIT: 5
}
export const HOUSE1_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    CAPACITY: 10,
    CAN_SPAWN: ["PAWN"],
    GOLD: 0,
    MEAT: 0,
    WOOD: 50,
    BUILD_TIME: 10,
    QUEUE_LIMIT: 5
}
export const HOUSE2_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    CAPACITY: 10,
    CAN_SPAWN: ["PAWN"],
    GOLD: 0,
    MEAT: 0,
    WOOD: 50,
    BUILD_TIME: 10,
    QUEUE_LIMIT: 5
}
export const HOUSE3_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    CAPACITY: 10,
    CAN_SPAWN: ["PAWN"],
    GOLD: 0,
    MEAT: 0,
    WOOD: 50,
    BUILD_TIME: 10,
    QUEUE_LIMIT: 5
}
export const MONASTERY_PROPERTIES: BuildingProperty = {
    MAX_HP: 3000,
    CAPACITY: 6,
    CAN_SPAWN: ["MONK", "SPELL_HEX_SHAMAN"],
    GOLD: 80,
    MEAT: 0,
    WOOD: 80,
    BUILD_TIME: 20,
    QUEUE_LIMIT: 5
}
export const TOWER_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 0,
    CAN_SPAWN: [],
    GOLD: 60,
    MEAT: 0,
    WOOD: 80,
    BUILD_TIME: 15,
    QUEUE_LIMIT: 5
}
export const CAVE_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 5,
    CAN_SPAWN: ["BEAR", "SNAKE", "SPIDER", "TURTLE", "LIZARD", "PANDA", "BAT", "BEE", "IMP"],
    GOLD: 80,
    MEAT: 30,
    WOOD: 80,
    BUILD_TIME: 20,
    QUEUE_LIMIT: 5
}

export const GOBLIN_HUT_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 8,
    CAN_SPAWN: ["SPEAR_GOBLIN", "PIG_SPEAR_GOBLIN", "TORCH_GOBLIN", "TROLL", "SKULL"],
    GOLD: 60,
    MEAT: 0,
    WOOD: 100,
    BUILD_TIME: 15,
    QUEUE_LIMIT: 5
}

export const FISH_HUT_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    CAPACITY: 6,
    CAN_SPAWN: ["BOMB_FISH", "HARPOON_SHARK", "PADDLE_SHARK", "BOAT"],
    GOLD: 50,
    MEAT: 0,
    WOOD: 90,
    BUILD_TIME: 15,
    QUEUE_LIMIT: 5
}

export const PIRATE_TOWER_PROPERTIES: BuildingProperty = {
    MAX_HP: 5000,
    CAPACITY: 0,
    CAN_SPAWN: [],
    GOLD: 70,
    MEAT: 0,
    WOOD: 90,
    BUILD_TIME: 18,
    QUEUE_LIMIT: 5
}