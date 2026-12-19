import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import net from "net"
import WebSocket from "ws"
import type { Db } from "../src/db"
import { connect, needsDb, startServer, TEST_URL, testDb } from "./helpers"

let db: Db, server: { host: string, stop(): void, onExit(listener: (code: number | null) => void): void }
before(async () => {
    if (!TEST_URL) return
    db = await testDb()
    server = await startServer({ DATABASE_URL: TEST_URL })
})
after(async () => { server?.stop(); await db?.close() })

async function register(username: string, displayName: string) {
    const res = await fetch(`http://${server.host}/api/register`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username, password: "matkhau123", displayName })
    })
    return res.headers.get("set-cookie")!.split(";")[0]
}

test("the lobby shows a signed-in player's name, a guest's number", needsDb, async () => {
    const cookie = await register("bao_ws", "Bảo")
    const room = "id1" + Date.now()
    const a = connect(server.host, { room, map: "ngaunhien3" }, { cookie })
    await a.next(m => m.t === "lobby")
    const b = connect(server.host, { room, map: "ngaunhien3" })
    const lobby = await b.next(m => m.t === "lobby" && m.players.length === 2)
    assert.deepEqual(lobby.names, { 1: "Bảo", 2: "Người chơi 2" })
    a.close(); b.close()
})

test("a page of this site (Origin = Host) is identified too", needsDb, async () => {
    const cookie = await register("mai_ws", "Mai")
    const room = "id1b" + Date.now()
    const a = connect(server.host, { room, map: "ngaunhien3" }, { cookie, origin: `http://${server.host}` })
    const lobby = await a.next(m => m.t === "lobby")
    assert.deepEqual(lobby.names, { 1: "Mai" })
    a.close()
})

test("the same account again in the room takes its place back, the old connection is replaced", needsDb, async () => {
    const cookie = await register("lan_ws", "Lan")
    const room = "id2" + Date.now()
    const guest = connect(server.host, { room, map: "ngaunhien3" })
    await guest.next(m => m.t === "lobby")
    const first = connect(server.host, { room, map: "ngaunhien3" }, { cookie })
    assert.equal((await first.next(m => m.t === "lobby")).you, 2)
    const second = connect(server.host, { room, map: "ngaunhien3" }, { cookie })
    assert.equal((await second.next(m => m.t === "lobby")).you, 2)
    assert.deepEqual(await first.closed, { code: 4001, reason: "replaced" })
    guest.close(); second.close()
})

test("an upgrade from another site connects as a guest: its cookie is ignored", needsDb, async () => {
    const cookie = await register("ha_ws", "Hà")
    const room = "id3" + Date.now()
    const evil = connect(server.host, { room, map: "ngaunhien3" }, { cookie, origin: "https://evil.test" })
    const lobby = await evil.next(m => m.t === "lobby")
    assert.deepEqual(lobby.names, { 1: "Người chơi 1" })
    evil.close()
})

test("an upgrade on another path is refused", needsDb, async () => {
    const ws = new WebSocket(`ws://${server.host}/other?room=x&map=ngaunhien3`)
    ws.on("error", () => {})
    let opened = false
    ws.on("open", () => { opened = true })
    await new Promise(resolve => ws.on("close", resolve))
    assert.equal(opened, false)
})

test("a client that resets the connection while its session is looked up does not crash the server", needsDb, async () => {
    // The upgrade handler waits for the database; the socket must still have an error listener then.
    let exited: number | null | undefined
    server.onExit(code => { exited = code })
    for (let i = 0; i < 30; i++) {
        const socket = net.connect(+server.host.split(":")[1], "127.0.0.1")
        await new Promise<void>(resolve => socket.on("connect", resolve))
        socket.on("error", () => {})
        socket.write([
            "GET /ws?room=reset&map=ngaunhien3 HTTP/1.1", `Host: ${server.host}`, "Connection: Upgrade", "Upgrade: websocket",
            "Sec-WebSocket-Version: 13", "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==", "Cookie: sid=x", "", ""
        ].join("\r\n"))
        socket.resetAndDestroy()
    }
    await new Promise(resolve => setTimeout(resolve, 500))
    assert.equal(exited, undefined, "the server process exited")
    assert.equal((await fetch(`http://${server.host}/api/me`)).status, 401)
})
