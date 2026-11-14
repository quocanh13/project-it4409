import { CavebornUnitType } from "../../types/enemies"

export interface CavebornProperties {
    MAX_HP: number
    SPEED: number
    DAMAGE: number
    ATTACK_RANGE: number
    ATTACK_DELAY: number
}

export const BEAR_PROPERTIES: CavebornProperties = {
    MAX_HP: 150,
    SPEED: 400,
    DAMAGE: 25,
    ATTACK_RANGE: 80,
    ATTACK_DELAY: 100
}

export const LIZARD_PROPERTIES: CavebornProperties = {
    MAX_HP: 90,
    SPEED: 500,
    DAMAGE: 15,
    ATTACK_RANGE: 70,
    ATTACK_DELAY: 100
}

export const SNAKE_PROPERTIES: CavebornProperties = {
    MAX_HP: 70,
    SPEED: 450,
    DAMAGE: 12,
    ATTACK_RANGE: 70,
    ATTACK_DELAY: 100
}

export const SPIDER_PROPERTIES: CavebornProperties = {
    MAX_HP: 80,
    SPEED: 550,
    DAMAGE: 14,
    ATTACK_RANGE: 70,
    ATTACK_DELAY: 100
}

export const TURTLE_PROPERTIES: CavebornProperties = {
    MAX_HP: 200,
    SPEED: 250,
    DAMAGE: 20,
    ATTACK_RANGE: 80,
    ATTACK_DELAY: 120
}

export const CAVEBORN_PROPERTIES: Record<CavebornUnitType, CavebornProperties> = {
    BEAR: BEAR_PROPERTIES,
    LIZARD: LIZARD_PROPERTIES,
    SNAKE: SNAKE_PROPERTIES,
    SPIDER: SPIDER_PROPERTIES,
    TURTLE: TURTLE_PROPERTIES
}

export const CAVE_PROPERTIES = {
    MAX_HP: 300
}
