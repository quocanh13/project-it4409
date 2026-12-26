// A sheep or a pig comes to the map every 5 seconds, on open land that can be walked to, until there are as many as the map
// may have; every page of an online match gets the same ones. GAME_URL: a page of the dev server; MAPS: the maps to try.
const { launch, newPage, check, done, BASE } = require('./lib.cjs')
const MAPS = 'ngaunhien3,songngoi1,quandao1,daorieng1,ngaunhien1_400,daorieng1_400'
const MOST = { ngaunhien3: 100, songngoi1: 95, quandao1: 85, daorieng1: 85, ngaunhien1_400: 250, daorieng1_400: 160 }

async function watch() {
    const { SHEEP_PROPERTY, PIG_PROPERTY } = await import('/src/game/configs/properties/resource.ts')
    const scene = window.__gameScene, game = scene.game, map = scene.gameMap, spawner = scene.animalSpawner
    game.loop.stop()
    scene.computers?.splice(0)
    const isAnimal = one => /(Sheep|Pig)$/.test(one.constructor.name)
    const animals = () => scene.gamePhysics.resources.getChildren().filter(one => one.active && isAnimal(one))
    const castles = scene.gamePhysics.factions.flatMap(faction => faction?.buildings.getChildren() ?? []).filter(one => one.constructor.name.endsWith('Castle'))
    const known = new Set(animals()), start = known.size, kinds = { Sheep: 0, Pig: 0 }, places = [], bad = [], times = []
    let now = game.loop.time, elapsed = 0, slowest = 0
    const step = () => {
        now += 1000 / 60; elapsed += 1 / 60
        game.loop.delta = 1000 / 60; game.loop.time = now
        game.scene.update(now, 1000 / 60)
    }
    const watchFor = seconds => {
        for (let i = 0; i < seconds * 60; i++) {
            step()
            for (const one of scene.gamePhysics.resources.getChildren()) {
                if (known.has(one) || !isAnimal(one)) continue
                known.add(one); times.push(elapsed)
                kinds[one.constructor.name.replace(/^_/, '')]++
                const area = map.getFootprint(one), foot = { x: one.x, y: one.y + one.getHeight() / 2 - 1 }, cell = map.cellAt(foot.x, foot.y)
                const others = [...scene.gamePhysics.factions.flatMap(faction => faction?.buildings.getChildren() ?? []), ...scene.gamePhysics.resources.getChildren()]
                const hit = others.find(other => other !== one && other.active && map.overlaps(area, map.getFootprint(other)))
                places.push([one.x, one.y])
                if (hit || map.isWater(foot.x, foot.y) || map.layers.land.terrain[cell] !== 1
                    || !castles.some(castle => map.canReach(castle.x, castle.y + castle.getHeight() / 2, foot.x, foot.y, 'land')))
                    bad.push([one.constructor.name, one.x, one.y, hit?.constructor.name])
            }
        }
    }
    watchFor(31)
    const steady = times.length, gaps = times.slice(1).map((time, i) => time - times[i])
    // The rest at once: the timer's own work, without playing the minutes in between.
    for (let i = 0; i < 400 && animals().length < spawner.most; i++) {
        const began = performance.now(); spawner.spawn(); slowest = Math.max(slowest, performance.now() - began)
        map.syncObstacles(now, true); watchFor(1 / 60)
    }
    const full = animals().length
    watchFor(12)
    const still = animals().length
    animals()[0].destroy()
    watchFor(6)
    return { start, steady, gaps: [Math.min(...gaps), Math.max(...gaps)].map(gap => Math.round(gap * 100) / 100), full, still, again: animals().length, kinds,
        spread: new Set(places.map(([x, y]) => `${Math.floor(x / map.widthInPixels * 3)},${Math.floor(y / map.heightInPixels * 3)}`)).size,
        bad, slowest: Math.round(slowest * 10) / 10, meat: [SHEEP_PROPERTY.MEAT, PIG_PROPERTY.MEAT] }
}

async function main() {
    const browser = await launch()
    try {
        for (const name of (process.env.MAPS || MAPS).split(',')) {
            const page = await newPage(browser)
            await page.goto(`${BASE}?map=${name}`)
            await page.waitForFunction(() => window.__gameScene?.gameMap && window.__gameScene.gameState?.castle, null, { timeout: 5 * 60_000 })
            const seen = await page.evaluate(watch), most = MOST[name]
            check(`${name}: an animal every 5 s on open land, up to ${most}`, seen.steady === 6 && seen.gaps.every(gap => Math.abs(gap - 5) < 0.1) && seen.bad.length === 0
                && seen.full === most && seen.still === most && seen.again === most && seen.spread >= 4 && seen.meat.join() === '60,140'
                && (seen.full - seen.start < 15 || Object.values(seen.kinds).every(count => count > 0)), JSON.stringify(seen))
            await page.close()
        }
    } finally { await browser.close() }
    done()
}
main().then(() => process.exit()).catch(error => { console.error(error); process.exit(1) })
