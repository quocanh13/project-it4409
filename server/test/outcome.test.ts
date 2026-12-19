import { test } from "node:test"
import assert from "node:assert/strict"
import { decideOutcome, type Report } from "../src/outcome"

const report = (n: number, winners: number[], h: string): Report => ({ n, winners, h })
const decide = (players: number[], reports: [number, Report][], left: number[] = [], desync = false) =>
    decideOutcome({ players, left: new Set(left), reports: new Map(reports), desync })

test("waits until every player still in the match has reported", () => {
    assert.equal(decide([1, 2], [[1, report(50, [1], "a")]]), null)
})

test("the same report from everyone: finished, winners win, the others lose", () => {
    const outcome = decide([1, 2, 3], [[1, report(50, [1], "a")], [2, report(50, [1], "a")], [3, report(50, [1], "a")]])
    assert.deepEqual(outcome, { status: "finished", turns: 50, finalHash: "a", results: { 1: "win", 2: "lose", 3: "lose" } })
})

test("the order of the winners does not matter", () => {
    assert.equal(decide([1, 2], [[1, report(60, [2, 1], "b")], [2, report(60, [1, 2], "b")]])?.status, "finished")
})

test("a player who left need not report and gets left", () => {
    assert.deepEqual(decide([1, 2], [[1, report(70, [1], "c")]], [2])?.results, { 1: "win", 2: "left" })
})

test("reports that differ: desync, and nobody wins or loses", () => {
    const outcome = decide([1, 2], [[1, report(50, [1], "a")], [2, report(50, [1], "z")]])
    assert.deepEqual(outcome, { status: "desync", turns: 50, finalHash: "a", results: { 1: null, 2: null } })
})

test("a match that split before ends as desync even when the reports agree", () => {
    assert.equal(decide([1, 2], [[1, report(50, [1], "a")], [2, report(50, [1], "a")]], [], true)?.status, "desync")
})

test("everyone left: nothing to decide here (the room closing abandons the match)", () => {
    assert.equal(decide([1, 2], [], [1, 2]), null)
})

test("a player who reported the agreed end and then left keeps win or lose", () => {
    // The loser closed its tab at the defeat screen; the winner's report came later.
    assert.deepEqual(decide([1, 2], [[1, report(50, [1], "a")], [2, report(50, [1], "a")]], [2])?.results, { 1: "win", 2: "lose" })
    // A leaver's report that differs from the stayers' does not count: it is just left.
    assert.deepEqual(decide([1, 2], [[1, report(50, [1], "a")], [2, report(50, [2], "a")]], [2])?.results, { 1: "win", 2: "left" })
})

test("a player who left before reporting is still left, whoever remains", () => {
    assert.deepEqual(decide([1, 2, 3], [[1, report(50, [1], "a")], [2, report(50, [1], "a")]], [3])?.results, { 1: "win", 2: "lose", 3: "left" })
})
