import { SpritesheetConfig } from "../../../types/configs";
import { HumanUnitType, UnitColor } from "../../../types/units";
import { PAWN_SPRITESHEETS as PAWN } from "./soldiers/pawn";
import { WARRIOR_SPRITESHEETS as WARRIOR } from "./soldiers/warrior";
import { MONK_SPRITESHEETS as MONK } from "./soldiers/monk";
import { ARCHER_SPRITESHEETS as ARCHER } from "./soldiers/archer";
import { LANCER_SPRITESHEETS as LANCER } from "./soldiers/lancer";

export const UNITS_SPRITESHEETS: Record<HumanUnitType, Record<UnitColor, Record<string, SpritesheetConfig>>> = {
    PAWN,
    WARRIOR,
    MONK,
    ARCHER,
    LANCER
};