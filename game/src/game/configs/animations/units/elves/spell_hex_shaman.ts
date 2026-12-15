import { AnimationConfig } from "../../../../types/configs"
import { FRAMERATE_RATIO } from "../../../game"
import {
    SPELL_HEX_SHAMAN_ACTION,
    SPELL_HEX_SHAMAN_SPRITESHEETS,
    SpellHexShamanAction
} from "../../../spritesheets/units/elves/spell_hex_shaman"

const FRAME_COUNTS: Record<SpellHexShamanAction, number> = {
    IDLE: 8,
    RUN: 4,
    TRANSFORMATION_SPELL: 11,
    EXPLOSION_SPELL: 10
}

export const SPELL_HEX_SHAMAN_ANIMATIONS = Object.fromEntries(
    SPELL_HEX_SHAMAN_ACTION.map(action => {
        const spritesheet = SPELL_HEX_SHAMAN_SPRITESHEETS[action]
        const animation: AnimationConfig = {
            key: spritesheet.key,
            spritesheetKey: spritesheet.key,
            repeat: action === "IDLE" || action === "RUN" ? -1 : 0,
            frameRate: 10 * FRAMERATE_RATIO,
            framesConfigArray: Array.from(
                { length: FRAME_COUNTS[action] },
                (_, index) => index
            )
        }
        return [action, animation]
    })
) as Record<SpellHexShamanAction, AnimationConfig>

export const SPELL_HEX_SHAMAN_ANIMATIONS_ARRAY: AnimationConfig[] =
    Object.values(SPELL_HEX_SHAMAN_ANIMATIONS)
