import { AnimationConfig } from "../../../types/configs";
import { HumanUnitType, UnitColor } from "../../../types/units";
import { PAWN_ANIMATIONS as PAWN } from "./pawn";
import { WARRIOR_ANIMATION as WARRIOR } from "./warrior";
import { MONK_ANIMATIONS as MONK } from "./monk";
import { ARCHER_ANIMATIONS as ARCHER } from "./archer";
import { LANCER_ANIMATIONS as LANCER } from "./lancer";

export const UNITS_ANIMATIONS: Record<HumanUnitType, Record<UnitColor, Record<string, AnimationConfig>>> = {
    PAWN,
    WARRIOR,
    MONK,
    ARCHER,
    LANCER
};