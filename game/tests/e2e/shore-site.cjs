// On the maps with islands every player finds a place for a fish hut that launches boats at the start of a match, builds
// it and gets a boat on the water. GAME_URL: a page of the dev server; MAPS: the maps to try, by name.
const { launch, newPage, check, done, BASE } = require('./lib.cjs')
const MAPS = 'daorieng1,daorieng2,daorieng3,daorieng4,daorieng1_400,quandao1,quandao2,quandao3,quandao4,quandao1_400'

function tryShores() {
    const scene = window.__gameScene, game = scene.game, map = scene.gameMap, controller = scene.gameController
    game.loop.stop()
    let now = game.loop.time
    const run = seconds => {
        for (let i = 0; i < seconds * 60; i++) {
            now += 1000 / 60
            game.loop.delta = 1000 / 60
            game.loop.time = now
            game.scene.update(now, 1000 / 60)
        }
    }
    scene.computers?.splice(0)
    const started = []
    for (const faction of scene.gamePhysics.factions) {
        if (!faction?.factionId) continue
        const id = faction.factionId
        const castle = faction.buildings.getChildren().find(one => one.constructor.name.endsWith('Castle'))
        let site, least = Infinity
        for (let dx = -2400; dx <= 2400; dx += 32) for (let dy = -2400; dy <= 2400; dy += 32) {
            const x = castle.x + dx, y = castle.y + dy, far = Math.hypot(dx, dy)
            if (far >= least || !map.nearestStand(x, y, 'water', 400) || controller.siteProblem('FISH_HUT', x, y, id)) continue
            site = { x, y }; least = far
        }
        const built = site && controller.placeBuilding('FISH_HUT', site.x, site.y, id)
        const hut = faction.buildings.getChildren().filter(one => one.constructor.name.endsWith('FishHut')).at(-1)
        started.push({ id, far: Math.round(least), built, hut })
    }
    run(16)
    for (const one of started) { const state = scene.gameStateOf(one.id); state.wood = state.gold = 1000; one.trained = one.hut?.trainUnit('BOAT') }
    run(13)
    return started.map(({ id, far, built, trained }) => {
        const boat = scene.gamePhysics.factions[id].units.getChildren().find(unit => unit.getUnitType() === 'BOAT')
        return { id, far, built, trained, afloat: !!boat && map.isWater(boat.x, boat.y) }
    })
}

async function main() {
    const browser = await launch()
    try {
        for (const name of (process.env.MAPS || MAPS).split(',')) {
            const page = await newPage(browser)
            await page.goto(`${BASE}?map=${name}`)
            await page.waitForFunction(() => window.__gameScene?.gameMap && window.__gameScene.gameState?.castle, null, { timeout: 5 * 60_000 })
            const results = await page.evaluate(tryShores)
            check(`${name}: every player can build a fish hut on the shore and launch a boat`,
                results.length > 1 && results.every(one => one.built === 'OK' && one.trained === 'OK' && one.afloat), JSON.stringify(results))
            await page.close()
        }
    } finally { await browser.close() }
    done()
}
main().then(() => process.exit()).catch(error => { console.error(error); process.exit(1) })
