// How a match ended, from what the pages report (the server knows no rules, see spec §4). Every page decides
// the end in the simulation itself, at the same turn: honest pages report exactly the same thing.

export type PlayerResult = "win" | "lose" | "left"

/** A page's "over": the turn the match was decided, the players still standing, the match's digest then. */
export interface Report { n: number, winners: number[], h: string }

export interface Outcome {
    status: "finished" | "desync"
    turns: number
    finalHash: string
    /** Per player: left when it left before the end (unless it had reported the agreed end); win or lose; null when the reports differ. */
    results: Record<number, PlayerResult | null>
}

/** The match's outcome once every player still in it has reported, null until then (and when nobody is left:
 * the room closing abandons the match). Reports that differ, or a match that split before, end as desync,
 * where nobody wins or loses. */
export function decideOutcome(args: {
    players: readonly number[], left: ReadonlySet<number>, reports: ReadonlyMap<number, Report>, desync: boolean
}): Outcome | null {
    const staying = args.players.filter(player => !args.left.has(player))
    if (!staying.length || staying.some(player => !args.reports.has(player))) return null
    const key = (report: Report) => `${report.n}|${[...report.winners].sort((a, b) => a - b).join(",")}|${report.h}`
    const first = args.reports.get(staying[0])!
    const agreed = !args.desync && staying.every(player => key(args.reports.get(player)!) === key(first))
    const results: Record<number, PlayerResult | null> = {}
    // A player who left after reporting what the others agreed on (a loser closing its tab at the defeat
    // screen) keeps its result; one who left without, or reported something else, just left.
    const reportedAgreed = (player: number) => agreed && args.reports.has(player) && key(args.reports.get(player)!) === key(first)
    for (const player of args.players)
        results[player] = args.left.has(player) && !reportedAgreed(player) ? "left" : !agreed ? null : first.winners.includes(player) ? "win" : "lose"
    return { status: agreed ? "finished" : "desync", turns: first.n, finalHash: first.h, results }
}
