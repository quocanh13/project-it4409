import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { connect, startServer } from "./helpers"

// The server without DATABASE_URL: guests only, nothing recorded, and the game plays as before.
let server: { host: string, stop(): void, onExit(listener: (code: number | null) => void): void }
before(async () => { server = await startServer({ DATABASE_URL: "" }) })
after(() => server?.stop())

test("without a database two guests play a match to its end: names in the lobby, over accepted, nothing saved", async () => {
    let exited = false
    server.onExit(() => { exited = true })
    const room = "nodb" + Math.random().toString(36).slice(2, 8)
    const a = connect(server.host, { room, map: "ngaunhien3", v: "test1" })
    await a.next(m => m.t === "lobby")
    const b = connect(server.host, { room, map: "ngaunhien3", v: "test1" })
    const lobby = await b.next(m => m.t === "lobby" && m.players.length === 2)
    assert.deepEqual(lobby.names, { 1: "Người chơi 1", 2: "Người chơi 2" })
    b.send({ t: "ready", ready: true })
    await a.next(m => m.t === "lobby" && m.ready.includes(2))
    a.send({ t: "start" })
    const start = await a.next(m => m.t === "start")
    assert.deepEqual(start.players, [1, 2])
    await a.next(m => m.t === "b" && m.n >= 5)
    const over = { t: "over", n: 5, winners: [1], h: "abc" }
    a.send(over)
    b.send(over)
    await new Promise(resolve => setTimeout(resolve, 500))
    assert.equal(a.messages.some(m => m.t === "saved"), false)
    assert.equal(a.ws.readyState, 1)
    assert.equal(b.ws.readyState, 1)
    assert.equal(exited, false)
    assert.equal((await fetch(`http://${server.host}/api/me`)).status, 503)
    a.close(); b.close()
})
