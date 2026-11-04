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

export const UNIT_TYPE = ["PAWN", "WARRIOR", "MONK"] as const
export type UnitType = typeof UNIT_TYPE[number]
export const UNIT_COLOR = ["BLUE", "BLACK", "PURPLE", "YELLOW", "RED"] as const
export type UnitColor = typeof UNIT_COLOR[number]