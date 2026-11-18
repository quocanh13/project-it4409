import { BuildingProperty } from "../../types/buildings"

export const ARCHERY_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    MAX_CAPACITY: 6,
    CAN_SPAWN: ["ARCHER"]
}
export const BARRACKS_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    MAX_CAPACITY: 10,
    CAN_SPAWN: ["WARRIOR", "LANCER"]
}
export const CASTLE_PROPERTIES: BuildingProperty = {
    MAX_HP: 10000,
    MAX_CAPACITY: 0,
    CAN_SPAWN: []
}
export const HOUSE1_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    MAX_CAPACITY: 10,
    CAN_SPAWN: ["PAWN"]
}
export const HOUSE2_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    MAX_CAPACITY: 10,
    CAN_SPAWN: ["PAWN"]
}
export const HOUSE3_PROPERTIES: BuildingProperty = {
    MAX_HP: 2000,
    MAX_CAPACITY: 10,
    CAN_SPAWN: ["PAWN"]
}
export const MONASTERY_PROPERTIES: BuildingProperty = {
    MAX_HP: 3000,
    MAX_CAPACITY: 6,
    CAN_SPAWN: ["MONK"]
}
export const TOWER_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    MAX_CAPACITY: 0,
    CAN_SPAWN: []
}
export const CAVE_PROPERTIES: BuildingProperty = {
    MAX_HP: 4000,
    MAX_CAPACITY: 5,
    CAN_SPAWN: ["BEAR", "SNAKE", "SPIDER", "TURTLE", "LIZARD"]
}