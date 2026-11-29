export const SCALE = 0.5
export const GRAVITY = 400
/** Camera zoom on a map: at start, the closest, and the factor of one step of the wheel or the +/- keys. */
export const CAMERA_ZOOM = { DEFAULT: 1.5, MAX: 3, STEP: 1.15 }
/** Scrolling the camera: speed in screen px per second (default and the limits of the slider), and how close
 * (px) to the window edge the mouse scrolls, over the game and over a panel. */
export const CAMERA_PAN = { SPEED: 1200, MIN_SPEED: 400, MAX_SPEED: 3000, EDGE: 20, PANEL_EDGE: 4 }
export const FRAMERATE_RATIO = 0.8
export const FINDING_TARGET_RANGE = 500
export const CALL_FOR_HELP_RANGE = 400
export const CALL_FOR_HELP_DELAY = 5000

/** Altitude level of a unit that flies above the ground (ground level is 0). */
export const FLYING_ALTITUDE_LEVEL = 1

/** Fog of war: how far (in cells of the fog, 32 px) things see, how dark a place seen before stays (0..255),
 * and how often (ms) sight is computed. */
export const FOG = {
    SIGHT: { UNIT: 8, FLYING_UNIT: 11, BUILDING: 9, TOWER: 13, CASTLE: 14 },
    EXPLORED_ALPHA: 135,
    UPDATE_INTERVAL: 100
}

export const DEPTH = {
    UNIT: 50,
    FLYING_UNIT: 90,
    BULDING: 70,
    TERRAIN: 10,
    RESOURCE: 60,
    EFFECT: 100,
    PROJECTILE: 100,
    HP_BAR: 110,
    /** Above everything in the world. */
    FOG: 950,
    /** Rings under selected units: below the units. */
    SELECTION: 45,
    SELECTION_BOX: 960
}