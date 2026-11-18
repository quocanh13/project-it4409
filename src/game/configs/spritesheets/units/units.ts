import { SpritesheetConfig } from "../../../types/configs";
import { HumanUnitType, UnitColor } from "../../../types/units";
import { PAWN_SPRITESHEETS as PAWN } from "./pawn";
import { WARRIOR_SPRITESHEETS as WARRIOR } from "./warrior";
import { MONK_SPRITESHEETS as MONK } from "./monk";
import { ARCHER_SPRITESHEETS as ARCHER } from "./archer";
import { LANCER_SPRITESHEETS as LANCER } from "./lancer";

export const UNITS_SPRITESHEETS: Record<HumanUnitType, Record<UnitColor, Record<string, SpritesheetConfig>>> = {
    PAWN,
    WARRIOR,
    MONK,
    ARCHER,
    LANCER
};