import { PAWN_PROPERTIES } from "./units"

export const TREE_PROPERTY = {
    MAX_HP: 40,
    WOOD: 10
}

export const SHEEP_PROPERTY = {
    MAX_HP: 100,
    MEAT: 10
}

export const PIG_PROPERTY = {
    MAX_HP: 100,
    MEAT: 10
}

export const GOLD_PROPERTY = [
    {
        MAX_HP: 1*4*PAWN_PROPERTIES.DAMAGE,
        HP_DIFF: 4*PAWN_PROPERTIES.DAMAGE,
        GOLD: 10
    },
    {
        MAX_HP: 3*4*PAWN_PROPERTIES.DAMAGE,
        HP_DIFF: 4*PAWN_PROPERTIES.DAMAGE,
        GOLD: 25
    },
    {
        MAX_HP: 8*6*PAWN_PROPERTIES.DAMAGE,
        HP_DIFF: 6*PAWN_PROPERTIES.DAMAGE,
        GOLD: 40
    },
    {
        MAX_HP: 15*8*PAWN_PROPERTIES.DAMAGE,
        HP_DIFF: 8*PAWN_PROPERTIES.DAMAGE,
        GOLD: 60
    },
    {
        MAX_HP: 30*10*PAWN_PROPERTIES.DAMAGE,
        HP_DIFF: 10*PAWN_PROPERTIES.DAMAGE,
        GOLD: 85
    },
    {
        MAX_HP: 45*15*PAWN_PROPERTIES.DAMAGE,
        HP_DIFF: 15*PAWN_PROPERTIES.DAMAGE,
        GOLD: 100
    }
]
