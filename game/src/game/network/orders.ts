import type { Command } from "./NetClient"

/**
 * Adds an order to those waiting to be sent, and takes its units out of the older ones it makes useless: clicks pile
 * up while the match is held up (a slow page or connection), and every page would look for a way for each of them.
 *
 * Only what surely replaces an order counts. A move replaces every older order of its units. A target replaces only
 * an older one at the same target: a unit that cannot hit it goes on with what it did before (see
 * MeleeUnit.orderTarget), so its older orders still matter. Training and building always stay.
 */
export function addOrder(queue: Command[], order: Command): void {
    if (order.type === "move" || order.type === "target") {
        const units = new Set(order.units)
        for (let i = queue.length - 1; i >= 0; i--) {
            const older = queue[i]
            if (older.type !== "move" && older.type !== "target") continue
            if (order.type === "target" && (older.type !== "target" || older.target !== order.target)) continue
            const left = older.units.filter(unit => !units.has(unit))
            if (left.length === 0) queue.splice(i, 1)
            else if (left.length < older.units.length) queue[i] = { ...older, units: left }
        }
    }
    queue.push(order)
}
