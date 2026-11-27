export const SCALE = 0.5
/**
 * Camera zoom. Sprites are drawn at SCALE, so a zoom of 1 / SCALE shows them at the size of the
 * original art (a 64 px map tile fills 64 screen pixels). The player zooms out down to the zoom that shows
 * the whole map, and in up to MAX. Each mouse wheel notch or +/- key multiplies the zoom by STEP.
 */
export const CAMERA_ZOOM = {
    DEFAULT: 2,
    MAX: 3,
    STEP: 1.15
}
export const GRAVITY = 400
export const FRAMERATE_RATIO = 0.8
export const FINDING_TARGET_RANGE = 500
export const CALL_FOR_HELP_RANGE = 1000
export const CALL_FOR_HELP_DELAY = 5000

export const DEPTH = {
    UNIT: 50,
    BULDING: 40,
    TERRAIN: 10,
    RESOURCE: 40,
    EFFECT: 60
}