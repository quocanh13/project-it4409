export const SCALE = 0.5
export const GRAVITY = 400
export const FRAMERATE_RATIO = 0.8
export const FINDING_TARGET_RANGE = 500
export const CALL_FOR_HELP_RANGE = 2000
export const CALL_FOR_HELP_DELAY = 5000
export const MAX_ZOOM = 1
export const MIN_ZOOM = 0.5
/** Camera on a map: zoom at start, the closest zoom, and the factor of one step of the wheel or +/-. */
export const CAMERA_ZOOM = { DEFAULT: 1.5, MAX: 3, STEP: 1.15 }
/** Scrolling the camera: speed in screen px per second (default and the limits of the slider), and how close
 * (px) to the window edge the mouse scrolls, over the game and over a panel. */
export const CAMERA_PAN = { SPEED: 1200, MIN_SPEED: 400, MAX_SPEED: 3000, EDGE: 20, PANEL_EDGE: 4 }

export const FLYING_ALTITUDE_LEVEL = 1

export const DEPTH = {
    UNIT: 50,
    FLYING_UNIT: 90,
    BULDING: 70,
    TERRAIN: 10,
    RESOURCE: 60,
    EFFECT: 100,
    PROJECTILE: 100,
    HP_BAR: 110,
    DECORATION: 20
}