// Shared by the e2e scripts: Chrome through playwright-core, checks, and a solo online match that ends.
// PLAYWRIGHT_CORE: path to playwright-core (or install it); GAME_URL: the server (default http://127.0.0.1:9400/);
// DATABASE_URL: the database the server writes to, for the checks that read it; HEADED=1 to watch.
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core')
const path = require('path')
const BASE = process.env.GAME_URL || 'http://127.0.0.1:9400/'
let failed = 0

const launch = () => chromium.launch({ channel: 'chrome', headless: !process.env.HEADED })
async function newPage(browser) {
    const page = await (await browser.newContext({ viewport: { width: 1200, height: 800 } })).newPage()
    page.on('pageerror', error => console.log('PAGE ERROR', error.message))
    return page
}
function check(name, ok, extra = '') {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`)
    if (!ok) failed++
}
function done() {
    console.log(failed ? `${failed} FAILED` : 'ALL PASS')
    process.exitCode = failed ? 1 : 0
}

/** Opens a new room alone and starts the match. */
async function startSoloMatch(page, room) {
    await page.goto(`${BASE}?map=ngaunhien3&online=${room}`)
    const start = page.getByRole('button', { name: 'Bắt đầu trận' })
    await start.waitFor({ timeout: 5 * 60_000 })
    await start.click()
    await page.waitForFunction(() => window.__gameScene?.online?.started, null, { timeout: 60_000 })
}

/** At turn `turn` (a multiple of 10), inside the simulation, the castles of every faction but `keep` (1 unless
 * said) fall: the match then ends there. A replay of the match is given the same, so it ends the same way. */
async function destroyOtherCastlesAt(page, turn, keep = 1) {
    await page.evaluate(([turn, keep]) => {
        const online = window.__gameScene.online
        const begin = online.beginTurn.bind(online)
        online.beginTurn = n => {
            if (n === turn) for (const entity of [...online.entities.values()])
                if (entity.active && entity.factionId !== keep && String(entity.texture?.key).endsWith('-castle')) entity.destroy()
            return begin(n)
        }
    }, [turn, keep])
}

/** Real orders in the match: the player's own units move off (twice, a few turns apart), so the log has turns with
 * commands. Returns how many units were given the orders. */
async function orderMoves(page) {
    const move = (dx, dy) => page.evaluate(([dx, dy]) => {
        const online = window.__gameScene.online
        const own = [...online.entities.values()].filter(e => e.active && e.factionId === online.you && typeof e.moveTo === 'function')
        online.move(own, own[0].x + dx, own[0].y + dy)
        return own.length
    }, [dx, dy])
    const count = await move(160, 96)
    const turn = await page.evaluate(() => window.__gameScene.online.currentTurn)
    await page.waitForFunction(turn => window.__gameScene.online.currentTurn >= turn + 8, turn, { timeout: 60_000 })
    await move(-96, 160)
    return count
}

/** A match's stored replay, unzipped. */
async function storedReplay(id) {
    const rows = await query('SELECT data FROM match_replays WHERE match_id = ?', [id])
    return rows.length ? JSON.parse(require('zlib').gunzipSync(rows[0].data).toString()) : null
}

/** Reads the database the server writes to (with server/'s mysql2). */
async function query(sql, params = []) {
    const mysql = require(path.join(__dirname, '../../../server/node_modules/mysql2/promise'))
    const connection = await mysql.createConnection({ uri: process.env.DATABASE_URL, timezone: 'Z' })
    try { return (await connection.query(sql, params))[0] } finally { await connection.end() }
}

module.exports = { BASE, launch, newPage, check, done, startSoloMatch, destroyOtherCastlesAt, orderMoves, storedReplay, query }
