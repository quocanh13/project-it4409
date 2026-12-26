export const SCALE = 0.5
export const GRAVITY = 400
export const FRAMERATE_RATIO = 0.8
export const FINDING_TARGET_RANGE = 500
/** How far (px) a call for help is heard: about what the screen shows around the fight. */
export const CALL_FOR_HELP_RANGE = 600
/** An idle unit attacks enemies that come this near (px), and looks for them this often (ms). */
export const AGGRO_RANGE = 250
export const LOOK_INTERVAL = 500
/** The same for the animals that belong to nobody: only who comes close to them. */
export const NEUTRAL_AGGRO_RANGE = 160
/** A unit that left its place without an order goes back when it is this far (px) from it. */
export const LEASH = 700
/** A pawn that is hit runs to its castle, unless it is already this near (px) to it. */
export const SAFE_DISTANCE = 300
/** At most this much room (px) may be between the ground of a new building and one of its owner's buildings, whichever
 * kind it is. */
export const BUILD_RANGE = 200
/** A building has to stand this far (px) from those of the other players. */
export const ENEMY_BUILD_DISTANCE = 500
/** A fish hut may also stand this far (px) from a castle of its owner, at most SHORE_DISTANCE from the water: on the big
 * maps the shore is farther away than BUILD_RANGE. */
export const SHORE_BUILD_RANGE = 2400
export const SHORE_DISTANCE = 200
/** A new sheep or pig, a new tree and a new gold come to the map this often (ms), while there are fewer of them than its
 * most (see getMostResources). */
export const ANIMAL_INTERVAL = 5000
export const TREE_INTERVAL = 5000
export const GOLD_INTERVAL = 20000
/** How many units a building takes orders for at a time. */
export const TRAINING_QUEUE_LIMIT = 5
/** What every player starts a match with. */
export const START_RESOURCES = { WOOD: 200, GOLD: 120, MEAT: 100 }
/** Units get on a boat from this far (px) and off it to land this near. */
export const BOARD_RANGE = 90
export const LANDING_RANGE = 160
export const CALL_FOR_HELP_DELAY = 5000
export const MAX_ZOOM = 1
export const MIN_ZOOM = 0.8
/** Camera on a map: zoom at start, the closest zoom, and the factor of one step of the wheel or +/-. */
export const CAMERA_ZOOM = { DEFAULT: 1.5, MAX: 3, STEP: 1.15 }
/** Scrolling the camera: speed in screen px per second (default and the limits of the slider), and how close
 * (px) to the window edge the mouse scrolls, over the game and over a panel. */
export const CAMERA_PAN = { SPEED: 1200, MIN_SPEED: 400, MAX_SPEED: 3000 }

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