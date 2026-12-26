export const WARRIOR_COLOR = ["BLUE", "BLACK", "PURPLE", "YELLOW", "RED"] as const
export const WARRIOR_ACTION = ["IDLE", "RUN", "ATTACK1", "ATTACK2", "GUARD"] as const
export type WarriorColor = typeof WARRIOR_COLOR[number]
export type WarriorAction = typeof WARRIOR_ACTION[number]

export const PAWN_COLOR = ["BLUE", "BLACK", "PURPLE", "YELLOW", "RED"] as const
export const PAWN_ACTION = [
    "IDLE",
    "IDLE_AXE",
    "IDLE_GOLD",
    "IDLE_HAMMER",
    "IDLE_KNIFE",
    "IDLE_MEAT",
    "IDLE_PICKAXE",
    "IDLE_WOOD",
    "RUN",
    "RUN_AXE",
    "RUN_GOLD",
    "RUN_HAMMER",
    "RUN_KNIFE",
    "RUN_MEAT",
    "RUN_PICKAXE",
    "RUN_WOOD",
    "INTERACT_AXE",
    "INTERACT_HAMMER",
    "INTERACT_KNIFE",
    "INTERACT_PICKAXE"
] as const
export type PawnColor = typeof PAWN_COLOR[number]
export type PawnAction = typeof PAWN_ACTION[number];

export const MONK_COLOR = ["BLUE", "BLACK", "PURPLE", "YELLOW", "RED"] as const
export const MONK_ACTION = ["IDLE", "RUN", "HEAL"] as const
export type MonkColor = typeof MONK_COLOR[number]
export type MonkAction = typeof MONK_ACTION[number]

export const ARCHER_COLOR = ["BLUE", "BLACK", "PURPLE", "YELLOW", "RED"] as const
export const ARCHER_ACTION = ["IDLE", "RUN", "SHOOT"] as const
export type ArcherColor = typeof ARCHER_COLOR[number]
export type ArcherAction = typeof ARCHER_ACTION[number]

export const LANCER_COLOR = ["BLUE", "BLACK", "PURPLE", "YELLOW", "RED"] as const
export const LANCER_DIRECTION = ["DOWN", "DOWNRIGHT", "RIGHT", "UPRIGHT", "UP"] as const
export const LANCER_ACTION = [
    "IDLE",
    "RUN",
    "DOWN_ATTACK",
    "DOWNRIGHT_ATTACK",
    "RIGHT_ATTACK",
    "UPRIGHT_ATTACK",
    "UP_ATTACK",
    "DOWN_DEFENCE",
    "DOWNRIGHT_DEFENCE",
    "RIGHT_DEFENCE",
    "UPRIGHT_DEFENCE",
    "UP_DEFENCE"
] as const
export type LancerColor = typeof LANCER_COLOR[number]
export type LancerDirection = typeof LANCER_DIRECTION[number]
export type LancerAction = typeof LANCER_ACTION[number]

export const UNIT_COLOR = ["BLUE", "BLACK", "PURPLE", "YELLOW", "RED"] as const
export type UnitColor = typeof UNIT_COLOR[number]

export const CAVEBORN_UNIT_TYPE = ["BEAR", "LIZARD", "SNAKE", "SPIDER", "TURTLE"] as const
export type CavebornUnitType = typeof CAVEBORN_UNIT_TYPE[number]

export const ENEMY_UNIT_TYPE = ["GNOLL", "GNOME", "MINOTAUR", "PANDA", "SKULL", "THIEF", "HARPOON_SHARK", "BOMB_FISH", "PADDLE_SHARK", "SPEAR_GOBLIN", "PIG_SPEAR_GOBLIN", "TORCH_GOBLIN", "PROJECTILE_HEX_SHAMAN", "SPELL_HEX_SHAMAN", "TROLL", "BAT", "BEE", "IMP"] as const
export type EnemyUnitType = typeof ENEMY_UNIT_TYPE[number]

export const HUMAN_UNIT_TYPE = ["PAWN", "WARRIOR", "MONK", "ARCHER", "LANCER"] as const
export type HumanUnitType = typeof HUMAN_UNIT_TYPE[number]

export const CAVEBORN_ACTION = [
    "IDLE",
    "RUN",
    "ATTACK",
    "HIT",
    "GUARD_IN",
    "GUARD_OUT"
] as const
export type CavebornAction = typeof CAVEBORN_ACTION[number]
export type BaseUnitProperty = {
    MAX_HP: number,
    DAMAGE: number,
    ATTACK_RANGE: number,
    SPEED: number,
    ATTACK_DELAY: number,
    FORMATION_TIER: number,
    CAPACITY: number,
    MEAT: number,
    GOLD: number,
    WOOD: number,
    /** Seconds it takes to train one. */
    TRAIN_TIME: number
}
export type RangedUnitProperty = BaseUnitProperty & {
    PROJECTILE_FLYING_DURATION: number,
    PROJECTILE_FRAME: number
}
export type EffectUnitProperty = BaseUnitProperty & {
    MAX_NUM_TARGET: number
}
export const UNIT_TYPES = ["WARRIOR", "ARCHER", "MONK", "LANCER", "PAWN", "BEAR", "LIZARD", "SPIDER", "SNAKE", "TURTLE", "GNOLL", "GNOME", "MINOTAUR", "PANDA", "SKULL", "THIEF", "HARPOON_SHARK", "BOMB_FISH", "PADDLE_SHARK", "SPEAR_GOBLIN", "PIG_SPEAR_GOBLIN", "TORCH_GOBLIN", "PROJECTILE_HEX_SHAMAN", "SPELL_HEX_SHAMAN", "TROLL", "BAT", "BEE", "IMP", "BOAT"] as const
export type UnitType = typeof UNIT_TYPES[number]

