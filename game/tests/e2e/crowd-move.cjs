// Groups of units sent somewhere all come to rest there, on top of each other: in a forest, round corners,
// through each other. Plays the real game offline, stepped by hand (60 steps a second, not drawn) so that it is fast
// and the same every time. GAME_URL: a page of the game (the dev server is enough, no game server needed).
const { launch, newPage, check, done, BASE } = require('./lib.cjs')

const GROUP = 12

/** In the page: helpers on window.crowd. */
function install() {
    const scene = window.__gameScene, game = scene.game, map = scene.gameMap, size = map.cellSize
    const grid = map.layers.land.grid
    game.loop.stop()
    let now = game.loop.time || performance.now()
    const step = () => {
        now += 1000 / 60
        game.loop.delta = 1000 / 60
        game.loop.time = now
        game.scene.update(now, 1000 / 60)
    }
    for (let i = 0; i < 30; i++) step()
    const Unit = scene.gamePhysics.getAllUnits().find(u => u.constructor.name.endsWith('Warrior')).constructor
    const centre = cell => ({ x: (cell % map.width + 0.5) * size, y: (Math.floor(cell / map.width) + 0.5) * size })
    const open = (x, y) => grid.isOpenAt(x, y, 0)
    /** Cells whose whole square of `r` cells around is open ground. */
    const clearing = r => {
        const found = []
        for (let y = r; y < map.height - r; y++) for (let x = r; x < map.width - r; x++) {
            let free = true
            for (let dy = -r; free && dy <= r; dy++) for (let dx = -r; free && dx <= r; dx++) free = open(x + dx, y + dy)
            if (free) found.push(y * map.width + x)
        }
        return found
    }
    const clear = () => { for (const unit of scene.gamePhysics.getAllUnits()) unit.destroy() }
    const spawn = (x, y, count) => {
        const columns = Math.ceil(Math.sqrt(count))
        return Array.from({ length: count }, (_, i) =>
            new Unit(scene, x + (i % columns - (columns - 1) / 2) * 48, y + (Math.floor(i / columns) - (columns - 1) / 2) * 48, 0, 1, 'BLUE'))
    }
    /** Steps until every unit rests or `seconds` passed. moving: units that never stopped; stuck: the most seconds
     * a unit that was to move went nowhere; flips: the most times one turned back (shaking); drift: how far (px)
     * one still slides once all rest; far: how far (px) one rests from the place it was sent to. */
    const run = (units, seconds) => {
        const places = units.map(u => ({ x: u.unitState.x, y: u.unitState.y }))
        const track = units.map(() => ({ stuck: 0, flips: 0 }))
        let t = 0
        const moving = unit => unit.unitState.constructor.name.includes('MoveState')
        let last = units.map(u => ({ x: u.x, y: u.y })), lastStep = last.map(p => ({ ...p })), dir = units.map(() => null)
        for (; t < seconds * 60 && units.some(moving); t++) {
            step()
            units.forEach((u, i) => {
                const d = { x: u.x - lastStep[i].x, y: u.y - lastStep[i].y }
                if (dir[i] && d.x * dir[i].x + d.y * dir[i].y < -0.01) track[i].flips++
                if (Math.hypot(d.x, d.y) > 0.05) dir[i] = d
                lastStep[i] = { x: u.x, y: u.y }
            })
            if (t % 60 === 59) units.forEach((u, i) => {
                if (moving(u) && Math.hypot(u.x - last[i].x, u.y - last[i].y) < u.getSpeed() / 10) track[i].stuck++
                last[i] = { x: u.x, y: u.y }
            })
        }
        // Units at rest stay where they are.
        for (let i = 0; i < 60; i++) step()
        const rest = units.map(u => ({ x: u.x, y: u.y }))
        let drift = 0
        for (let i = 0; i < 120; i++) step()
        units.forEach((u, i) => { drift = Math.max(drift, Math.hypot(u.x - rest[i].x, u.y - rest[i].y)) })
        let overlap = 0
        units.forEach((a, i) => units.slice(i + 1).forEach(b => {
            overlap = Math.max(overlap, a.getCollisionRadius() + b.getCollisionRadius() - Math.hypot(a.x - b.x, a.y - b.y))
        }))
        return { seconds: Math.round(t / 6) / 10, moving: units.filter(moving).length,
            stuck: Math.max(...track.map(v => v.stuck)), flips: Math.max(...track.map(v => v.flips)),
            far: Math.round(Math.max(...units.map((u, i) => Math.hypot(u.x - places[i].x, u.y - places[i].y)))),
            drift: Math.round(drift), overlap: Math.round(overlap) }
    }
    window.crowd = { scene, map, grid, size, centre, open, clearing, clear, spawn, run, step }
}

/** Click on a spot in the forest with room for fewer units than are sent: as one group, or (`single`) every unit
 * with an order of its own, so that all of them are sent to the very same point. */
function forest([count, single]) {
    const { scene, map, grid, size, centre, clearing, clear, spawn, run } = window.crowd
    clear()
    const meadows = clearing(3)
    // How many places 48 px apart a unit can walk straight to from the click.
    const straightRoom = p => {
        let room = 0
        for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++)
            if (map.canMoveSegment(p.x, p.y, p.x + dx * 48, p.y + dy * 48, 'land')) room++
        return room
    }
    const candidates = []
    for (let cell = 0; cell < map.width * map.height; cell++) {
        if (!grid.isOpen(cell, 0)) continue
        const p = centre(cell)
        const room = straightRoom(p)
        if (room > count / 2) continue
        const near = meadows.find(m => {
            const d = Math.hypot(centre(m).x - p.x, centre(m).y - p.y) / size
            return d > 6 && d < 25 && grid.canReach(m, cell)
        })
        if (near !== undefined) candidates.push({ p, room, start: centre(near) })
    }
    const results = []
    for (const i of [0, 1, 2, 3]) {
        const c = candidates[Math.floor(candidates.length * (i + 0.5) / 4)]
        if (!c) continue
        const units = spawn(c.start.x, c.start.y, count)
        for (const group of single ? units.map(unit => [unit]) : [units]) scene.gameController.executeMove(group, c.p.x, c.p.y)
        results.push({ room: c.room, ...run(units, 60) })
        clear()
    }
    return { candidates: candidates.length, results }
}

/** Two groups on open ground swap places. */
function swap(count) {
    const { scene, centre, clearing, clear, spawn, run } = window.crowd
    clear()
    const spots = clearing(6)
    const c = centre(spots[Math.floor(spots.length / 2)])
    const a = spawn(c.x - 250, c.y, count / 2), b = spawn(c.x + 250, c.y, count / 2)
    scene.gameController.executeMove(a, c.x + 250, c.y)
    scene.gameController.executeMove(b, c.x - 250, c.y)
    const result = run([...a, ...b], 60)
    clear()
    return { spots: spots.length, ...result }
}

/** A group goes a long way round obstacles, several times. */
function march(count) {
    const { scene, map, size, grid, centre, clearing, clear, spawn, run } = window.crowd
    clear()
    const spots = clearing(2)
    const results = []
    for (let i = 0; i < spots.length && results.length < 5; i += Math.ceil(spots.length / 40)) {
        const a = spots[i]
        const goal = spots.find(b => grid.canReach(a, b) && Math.hypot(centre(a).x - centre(b).x, centre(a).y - centre(b).y) > 15 * size
            && map.findPath(centre(a).x, centre(a).y, centre(b).x, centre(b).y).length >= 5)
        if (goal === undefined) continue
        const units = spawn(centre(a).x, centre(a).y, count)
        scene.gameController.executeMove(units, centre(goal).x, centre(goal).y)
        results.push(run(units, 120))
        clear()
    }
    return results
}

async function main() {
    const browser = await launch()
    try {
        const page = await newPage(browser)
        await page.goto(`${BASE}?map=ngaunhien3&test=1`)
        await page.waitForFunction(() => window.__gameScene?.gameMap && window.__gameScene.gameState?.castle, null, { timeout: 5 * 60_000 })
        await page.evaluate(install)
        const rests = (r, far = 60) => r.moving === 0 && r.stuck <= 2 && r.flips <= 200 && r.drift <= 2 && r.far <= far
        const f = await page.evaluate(forest, [GROUP, false])
        check('forest spots to test', f.results.length === 4, `(${f.candidates} candidates)`)
        for (const r of f.results) check(`forest with room for ${r.room} of ${GROUP}: all come to rest`, rests(r), JSON.stringify(r))
        const o = await page.evaluate(forest, [6, true])
        for (const r of o.results) check('forest, 6 units sent to one point one by one: all come to rest there', rests(r, 150), JSON.stringify(r))
        const s = await page.evaluate(swap, GROUP)
        check('two groups pass through each other, each stands together on the point it was sent to', rests(s, 6), JSON.stringify(s))
        const m = await page.evaluate(march, GROUP)
        check('marches to test', m.length === 5)
        for (const r of m) check('march round obstacles', rests(r), JSON.stringify(r))
    } finally { await browser.close() }
    done()
}
main().catch(error => { console.error(error); process.exit(1) })
