import { NavGrid } from "./NavGrid"

/**
 * True if a unit can walk in a straight line from the centre of cell a to the centre of cell b:
 * every cell the segment touches is open on a's level. Where the segment passes exactly through a
 * cell corner, both cells beside the corner must be open (no corner cutting).
 */
export function hasLineOfSight(grid: NavGrid, a: number, b: number): boolean {
    const w = grid.width
    const level = grid.level[a]
    if (!grid.isOpen(a, level) || !grid.isOpen(b, level)) return false
    let x = a % w
    let y = (a - x) / w
    const bx = b % w
    const by = (b - bx) / w
    const sx = Math.sign(bx - x)
    const sy = Math.sign(by - y)
    const nx = Math.abs(bx - x)
    const ny = Math.abs(by - y)
    let ix = 0
    let iy = 0
    while (ix < nx || iy < ny) {
        // Which cell border does the segment cross next: vertical (x changes) or horizontal (y changes)?
        const decision = (1 + 2 * ix) * ny - (1 + 2 * iy) * nx
        if (decision === 0) {
            if (!grid.isOpenAt(x + sx, y, level) || !grid.isOpenAt(x, y + sy, level)) return false
            x += sx
            y += sy
            ix++
            iy++
        } else if (decision < 0) {
            x += sx
            ix++
        } else {
            y += sy
            iy++
        }
        if (!grid.isOpenAt(x, y, level)) return false
    }
    return true
}

/**
 * How far (in cells) a straight move may drift sideways from the line between two waypoint centres and
 * still only touch open cells. A unit turns towards the next waypoint as soon as it is within a few
 * pixels of the current one (UnitState: 6 px = 0.19 cell), so its real line is shifted by that much.
 */
export const SMOOTHING_MARGIN = 0.25

/**
 * True if the segment between two points (in cell units: cell (x, y) spans [x, x + 1) x [y, y + 1)) only
 * touches cells open on `level`. Where it passes exactly through a cell corner, both cells beside the
 * corner must be open. Amanatides-Woo grid traversal.
 */
export function segmentIsClear(grid: NavGrid, x0: number, y0: number, x1: number, y1: number, level: number): boolean {
    let cx = Math.floor(x0)
    let cy = Math.floor(y0)
    const ex = Math.floor(x1)
    const ey = Math.floor(y1)
    const dx = x1 - x0
    const dy = y1 - y0
    const sx = Math.sign(dx)
    const sy = Math.sign(dy)
    const deltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity
    const deltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity
    let nextX = dx !== 0 ? ((sx > 0 ? cx + 1 : cx) - x0) / dx : Infinity
    let nextY = dy !== 0 ? ((sy > 0 ? cy + 1 : cy) - y0) / dy : Infinity
    let steps = Math.abs(ex - cx) + Math.abs(ey - cy)
    if (!grid.isOpenAt(cx, cy, level)) return false
    while (steps > 0) {
        if (Math.abs(nextX - nextY) < 1e-9) {
            if (!grid.isOpenAt(cx + sx, cy, level) || !grid.isOpenAt(cx, cy + sy, level)) return false
            cx += sx
            cy += sy
            nextX += deltaX
            nextY += deltaY
            steps -= 2
        } else if (nextX < nextY) {
            cx += sx
            nextX += deltaX
            steps--
        } else {
            cy += sy
            nextY += deltaY
            steps--
        }
        if (!grid.isOpenAt(cx, cy, level)) return false
    }
    return true
}

/**
 * Like hasLineOfSight(), but the whole band `margin` cells wide on each side of the line is clear: the
 * centre line and the two lines shifted sideways by `margin` all pass. As margin < 0.5, any cell that
 * touches the band also touches one of the three lines.
 */
export function hasClearLine(grid: NavGrid, a: number, b: number, margin = SMOOTHING_MARGIN): boolean {
    if (!hasLineOfSight(grid, a, b)) return false
    if (margin <= 0) return true
    const w = grid.width
    const level = grid.level[a]
    const ax = (a % w) + 0.5
    const ay = Math.floor(a / w) + 0.5
    const bx = (b % w) + 0.5
    const by = Math.floor(b / w) + 0.5
    const length = Math.hypot(bx - ax, by - ay)
    if (length === 0) return true
    const ox = -(by - ay) / length * margin
    const oy = (bx - ax) / length * margin
    return segmentIsClear(grid, ax + ox, ay + oy, bx + ox, by + oy, level)
        && segmentIsClear(grid, ax - ox, ay - oy, bx - ox, by - oy, level)
}

/**
 * Removes the waypoints a unit does not need ("string pulling"): from each kept waypoint the unit heads
 * straight for the farthest later cell of the path it can reach with a clear band of `margin` cells on
 * both sides (see SMOOTHING_MARGIN). The three cells of a stair are always kept, because a stair top is
 * never in line of sight.
 */
export function smoothPath(grid: NavGrid, cells: readonly number[], margin = SMOOTHING_MARGIN): number[] {
    if (cells.length <= 2) return cells.slice()
    const waypoints = [cells[0]]
    let anchor = 0
    while (anchor < cells.length - 1) {
        let reach = anchor + 1
        while (reach + 1 < cells.length && hasClearLine(grid, cells[anchor], cells[reach + 1], margin)) reach++
        waypoints.push(cells[reach])
        anchor = reach
    }
    return waypoints
}

/** Straight-line length of a list of waypoints, in cells. */
export function waypointLength(grid: NavGrid, waypoints: readonly number[]): number {
    const w = grid.width
    let length = 0
    for (let k = 1; k < waypoints.length; k++) {
        const ax = waypoints[k - 1] % w
        const bx = waypoints[k] % w
        length += Math.hypot(bx - ax, (waypoints[k] - bx) / w - (waypoints[k - 1] - ax) / w)
    }
    return length
}
