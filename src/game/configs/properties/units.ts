import { RangedUnitProperty, BaseUnitProperty, UnitType} from "../../types/units"

export const ARCHER_PROPERTIES: RangedUnitProperty = {
    MAX_HP: 300,
    SPEED: 100,
    DAMAGE: 30,
    ATTACK_RANGE: 300,
    ATTACK_DELAY: 500,
    FORMATION_TIER: 3,
    PROJECTILE_FLYING_DURATION : 2,
    PROJECTILE_FRAME: 6,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const WARRIOR_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 600,
    SPEED: 80,
    DAMAGE: 20,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 1000,
    FORMATION_TIER: 1,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const MONK_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 300,
    SPEED: 100,
    DAMAGE: 15,
    ATTACK_RANGE: 300,
    ATTACK_DELAY: 500,
    FORMATION_TIER: 4,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const LANCER_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 400,
    SPEED: 80,
    DAMAGE: 25,
    ATTACK_RANGE: 75,
    ATTACK_DELAY: 1000,
    FORMATION_TIER: 3,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const PAWN_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 400,
    SPEED: 150,
    DAMAGE: 20,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 1000,
    FORMATION_TIER: 4,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const BEAR_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 1500,
    SPEED: 80,
    DAMAGE: 40,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 1500,
    FORMATION_TIER: 1,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const LIZARD_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 400,
    SPEED: 150,
    DAMAGE: 20,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 500,
    FORMATION_TIER: 2,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const SNAKE_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 400,
    SPEED: 150,
    DAMAGE: 15,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 400,
    FORMATION_TIER: 2,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const SPIDER_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 500,
    SPEED: 100,
    DAMAGE: 20,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 1000,
    FORMATION_TIER: 2,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const TURTLE_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 800,
    SPEED: 50,
    DAMAGE: 60,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 2000,
    FORMATION_TIER: 1,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const GNOLL_PROPERTIES: RangedUnitProperty = {
    MAX_HP: 300,
    SPEED: 100,
    DAMAGE: 25,
    ATTACK_RANGE: 300,
    ATTACK_DELAY: 800,
    PROJECTILE_FLYING_DURATION: 1,
    PROJECTILE_FRAME: 5,
    FORMATION_TIER: 3,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const GNOME_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 250,
    SPEED: 130,
    DAMAGE: 15,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 500,
    FORMATION_TIER: 2,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const MINOTAUR_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 4000,
    SPEED: 50,
    DAMAGE: 150,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 3000,
    FORMATION_TIER: 1,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const PANDA_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 1200,
    SPEED: 80,
    DAMAGE: 45,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 1500,
    FORMATION_TIER: 1,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const SKULL_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 250,
    SPEED: 130,
    DAMAGE: 20,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 600,
    FORMATION_TIER: 1,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const THIEF_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 300,
    SPEED: 160,
    DAMAGE: 18,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 500,
    FORMATION_TIER: 2,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const HARPOON_SHARK_PROPERTIES: RangedUnitProperty = {
    MAX_HP: 450,
    SPEED: 90,
    DAMAGE: 30,
    ATTACK_RANGE: 320,
    ATTACK_DELAY: 1000,
    PROJECTILE_FLYING_DURATION: 1.5,
    PROJECTILE_FRAME: 5,
    FORMATION_TIER: 1,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const BOMB_FISH_PROPERTIES: RangedUnitProperty = {
    MAX_HP: 400,
    SPEED: 90,
    DAMAGE: 35,
    ATTACK_RANGE: 300,
    ATTACK_DELAY: 1200,
    PROJECTILE_FLYING_DURATION: 1.5,
    PROJECTILE_FRAME: 4,
    FORMATION_TIER: 3,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const SPEAR_GOBLIN_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 320,
    SPEED: 105,
    DAMAGE: 24,
    ATTACK_RANGE: 10,
    ATTACK_DELAY: 800,
    FORMATION_TIER: 2,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const PIG_SPEAR_GOBLIN_PROPERTIES: BaseUnitProperty = {
    ...SPEAR_GOBLIN_PROPERTIES
}

export const TORCH_GOBLIN_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 280,
    SPEED: 115,
    DAMAGE: 10,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 700,
    FORMATION_TIER: 2,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const PADDLE_SHARK_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 500,
    SPEED: 95,
    DAMAGE: 32,
    ATTACK_RANGE: 10,
    ATTACK_DELAY: 900,
    FORMATION_TIER: 1,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const BAT_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 250,
    SPEED: 150,
    DAMAGE: 18,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 500,
    FORMATION_TIER: 2,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const BEE_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 180,
    SPEED: 160,
    DAMAGE: 15,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 600,
    FORMATION_TIER: 3,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const IMP_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 300,
    SPEED: 130,
    DAMAGE: 25,
    ATTACK_RANGE: 5,
    ATTACK_DELAY: 800,
    FORMATION_TIER: 2,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const HEX_SHAMAN_PROPERTIES: RangedUnitProperty = {
    MAX_HP: 300,
    SPEED: 100,
    DAMAGE: 500,
    ATTACK_RANGE: 320,
    ATTACK_DELAY: 1000,
    PROJECTILE_FLYING_DURATION: 1.5,
    PROJECTILE_FRAME: 5,
    FORMATION_TIER: 3,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const TROLL_PROPERTIES: BaseUnitProperty = {
    MAX_HP: 2500,
    SPEED: 60,
    DAMAGE: 120,
    ATTACK_RANGE: 12,
    ATTACK_DELAY: 2500,
    FORMATION_TIER: 1,
    CAPACITY: 1,
    GOLD: 1,
    MEAT: 1,
    WOOD: 1
}

export const UNIT_PROPERTIES: Record<UnitType, BaseUnitProperty> = {
    "ARCHER" : ARCHER_PROPERTIES,
    "WARRIOR" : WARRIOR_PROPERTIES,
    "MONK": MONK_PROPERTIES,
    "LANCER": LANCER_PROPERTIES,
    "PAWN": PAWN_PROPERTIES,
    "BEAR": BEAR_PROPERTIES,
    "LIZARD": LIZARD_PROPERTIES,
    "SNAKE": SNAKE_PROPERTIES,
    "SPIDER": SPIDER_PROPERTIES,
    "TURTLE": TURTLE_PROPERTIES,
    "GNOLL": GNOLL_PROPERTIES,
    "GNOME": GNOME_PROPERTIES,
    "MINOTAUR": MINOTAUR_PROPERTIES,
    "PANDA": PANDA_PROPERTIES,
    "SKULL": SKULL_PROPERTIES,
    "THIEF": THIEF_PROPERTIES,
    "HARPOON_SHARK": HARPOON_SHARK_PROPERTIES,
    "BOMB_FISH": BOMB_FISH_PROPERTIES,
    "PADDLE_SHARK": PADDLE_SHARK_PROPERTIES,
    "SPEAR_GOBLIN": SPEAR_GOBLIN_PROPERTIES,
    "PIG_SPEAR_GOBLIN": PIG_SPEAR_GOBLIN_PROPERTIES,
    "TORCH_GOBLIN": TORCH_GOBLIN_PROPERTIES,
    "HEX_SHAMAN": HEX_SHAMAN_PROPERTIES,
    "TROLL": TROLL_PROPERTIES,
    "BAT": BAT_PROPERTIES,
    "BEE": BEE_PROPERTIES,
    "IMP": IMP_PROPERTIES
}