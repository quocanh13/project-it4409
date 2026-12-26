// A sheep or pig and a tree come to the map every 5 seconds and a gold every 20, on open land that can be walked to, until
// there are as many as the map may have. (That every page of an online match gets the same ones: click-sync.cjs.)
// GAME_URL: a page of the dev server; MAPS: the maps to try, tried side by side.
const { launch, newPage, check, done, BASE } = require('./lib.cjs')
const MAPS = 'ngaunhien3,songngoi1,quandao1,daorieng1,ngaunhien1_400,daorieng1_400'
/** Animals, trees, golds. */
const MOST = { ngaunhien3: [100, 900, 85], songngoi1: [95, 700, 85], quandao1: [85, 320, 65], daorieng1: [85, 320, 60], biengiua1: [95, 700, 85], haiphe1: [95, 700, 85], ngaunhien1_400: [250, 6400, 250], daorieng1_400: [160, 2100, 250] }
const EVERY = [5, 5, 20]

async function watch() {
    const scene = window.__gameScene, game = scene.game, map = scene.gameMap, { gamePhysics } = scene
    game.loop.stop()
    scene.computers?.splice(0)
    const patterns = { animals: /(Sheep|Pig)$/, trees: /Tree$/, golds: /Gold$/ }
    const buildings = () => gamePhysics.factions.flatMap(faction => faction?.buildings.getChildren() ?? [])
    const castles = buildings().filter(one => one.constructor.name.endsWith('Castle'))
    const known = new Set(gamePhysics.resources.getChildren())
    const kinds = Object.fromEntries(Object.entries(patterns).map(([name, pattern]) => {
        const all = () => gamePhysics.resources.getChildren().filter(one => one.active && pattern.test(one.constructor.name))
        return [name, { pattern, all, start: all().length, times: [], variants: {}, bad: [], places: new Set() }]
    }))
    let now = game.loop.time, elapsed = 0, slowest = 0
    const look = () => {
        for (const one of gamePhysics.resources.getChildren()) {
            if (known.has(one)) continue
            known.add(one)
            const kind = Object.values(kinds).find(({ pattern }) => pattern.test(one.constructor.name))
            kind.times.push(elapsed)
            const variant = one.variant ?? one.constructor.name.replace(/^_/, '')
            kind.variants[variant] = (kind.variants[variant] ?? 0) + 1
            const area = map.getFootprint(one), foot = { x: one.x, y: one.y + one.getHeight() / 2 - 1 }, cell = map.cellAt(foot.x, foot.y)
            const hit = [...buildings(), ...gamePhysics.resources.getChildren()].find(other => other !== one && other.active && map.overlaps(area, map.getFootprint(other)))
            kind.places.add(`${Math.floor(one.x / map.widthInPixels * 3)},${Math.floor(one.y / map.heightInPixels * 3)}`)
            if (hit || map.isWater(foot.x, foot.y) || map.layers.land.terrain[cell] !== 1
                || !castles.some(castle => map.canReach(castle.x, castle.y + castle.getHeight() / 2, foot.x, foot.y, 'land')))
                kind.bad.push([one.constructor.name, one.x, one.y, hit?.constructor.name])
        }
    }
    const watchFor = seconds => {
        for (let i = 0; i < seconds * 60; i++) {
            now += 1000 / 60; elapsed += 1 / 60
            game.loop.delta = 1000 / 60; game.loop.time = now
            game.scene.update(now, 1000 / 60)
            if (known.size !== gamePhysics.resources.getLength()) look()
        }
    }
    watchFor(41)
    for (const kind of Object.values(kinds)) kind.gaps = kind.times.map((time, i) => Math.round((time - (kind.times[i - 1] ?? 0)) * 10) / 10)
    // The rest at once: the timers' own work, without playing the minutes in between.
    for (const [name, spawner] of Object.entries(scene.spawners)) {
        const kind = kinds[name]
        kind.most = spawner.most
        for (let i = 0; i < 600 && spawner.count() < spawner.most; i++) {
            const began = performance.now(); spawner.spawn(); slowest = Math.max(slowest, performance.now() - began)
            map.syncObstacles(now, true); look()
        }
        kind.full = kind.all().length
    }
    watchFor(21)
    for (const kind of Object.values(kinds)) { kind.still = kind.all().length; kind.all()[0].destroy() }
    watchFor(21)
    return { slowest: Math.round(slowest), kinds: Object.fromEntries(Object.entries(kinds).map(([name, { start, gaps, most, full, still, all, variants, bad, places }]) =>
        [name, { start, gaps, most, full, still, again: all().length, variants, bad, spread: places.size }])) }
}

async function tryMap(browser, name) {
    const page = await newPage(browser)
    await page.goto(`${BASE}?map=${name}`)
    await page.waitForFunction(() => window.__gameScene?.gameMap && window.__gameScene.gameState?.castle, null, { timeout: 5 * 60_000 })
    const { kinds, slowest } = await page.evaluate(watch)
    Object.entries(kinds).forEach(([kind, seen], i) => {
        const most = MOST[name][i]
        check(`${name}: ${kind} every ${EVERY[i]} s on open land, up to ${most}`, seen.gaps.length === Math.min(Math.floor(41 / EVERY[i]), most - seen.start)
            && seen.gaps.every(gap => Math.abs(gap - EVERY[i]) <= 0.1) && seen.bad.length === 0 && seen.most === most
            && seen.full === most && seen.still === most && seen.again === most && seen.spread >= 3, JSON.stringify(seen))
    })
    console.log(`${name}: the slowest took ${slowest} ms`)
    await page.close()
}

async function main() {
    const browser = await launch()
    try { await Promise.all((process.env.MAPS || MAPS).split(',').map(name => tryMap(browser, name))) } finally { await browser.close() }
    done()
}
main().then(() => process.exit()).catch(error => { console.error(error); process.exit(1) })
