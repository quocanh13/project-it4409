import { after, test } from "node:test"
import assert from "node:assert/strict"
import http from "http"
import type { AddressInfo } from "net"
import { HttpError, readJson, sendJson } from "../src/http"

/** A server that echoes the JSON it reads, or answers with the HttpError readJson throws (as the API does). */
const server = http.createServer(async (req, res) => {
    try { sendJson(res, 200, await readJson(req)) }
    catch (error) {
        if (!(error instanceof HttpError)) throw error
        sendJson(res, error.status, { error: error.code }, error.status === 413 ? { connection: "close" } : {})
    }
})
const ready = new Promise<number>(resolve => server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)))
after(() => { server.closeAllConnections(); server.close() })

/** One request; the response as the client received it. `chunks` are written one after the other. */
async function request(chunks: (string | Buffer)[], headers: Record<string, string>, announce = false) {
    const port = await ready
    return new Promise<{ status: number, headers: http.IncomingHttpHeaders, body: string }>((resolve, reject) => {
        const size = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
        const req = http.request({ host: "127.0.0.1", port, method: "POST", agent: false,
            headers: { ...(announce ? { "content-length": String(size) } : {}), ...headers } }, res => {
            let body = ""
            res.on("data", chunk => body += chunk)
            res.on("end", () => resolve({ status: res.statusCode!, headers: res.headers, body }))
        })
        req.on("error", reject)
        for (const chunk of chunks) req.write(chunk)
        req.end()
    })
}
const json = { "content-type": "application/json" }

test("a JSON object is read", async () => {
    const res = await request([JSON.stringify({ a: 1 })], { "content-type": "application/json; charset=utf-8" })
    assert.deepEqual([res.status, JSON.parse(res.body)], [200, { a: 1 }])
})

test("another content type, malformed JSON and non-objects are 400 BAD_REQUEST", async () => {
    for (const [body, headers] of [["{}", { "content-type": "text/plain" }], ["{}", {}], ["{}", { "content-type": "application/jsonx" }],
        ["{nope", json], ["[1]", json], ["null", json], ["", json]] as const) {
        const res = await request([body], { ...headers })
        assert.deepEqual([res.status, JSON.parse(res.body)], [400, { error: "BAD_REQUEST" }], JSON.stringify([body, headers]))
    }
})

test("an oversize body is answered 413 TOO_LARGE, delivered, with Connection: close", async () => {
    // Declared by Content-Length: refused before it is read.
    const declared = await request(["x".repeat(5000)], json, true)
    assert.deepEqual([declared.status, JSON.parse(declared.body), declared.headers.connection], [413, { error: "TOO_LARGE" }, "close"])
    // Chunked, no length: refused as soon as it passes the limit, though the client keeps sending.
    const chunked = await request(Array.from({ length: 64 }, () => Buffer.alloc(16 * 1024, 97)), json)
    assert.deepEqual([chunked.status, JSON.parse(chunked.body), chunked.headers.connection], [413, { error: "TOO_LARGE" }, "close"])
    // Exactly at the limit is fine.
    const body = JSON.stringify({ pad: "x".repeat(4096 - '{"pad":""}'.length) })
    assert.equal(body.length, 4096)
    assert.equal((await request([body], json, true)).status, 200)
})
