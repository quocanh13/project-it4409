// The computer plays the other bases of an offline match by the player's rules. Plays the real game, stepped by hand
// without drawing. GAME_URL: a page of the game (the dev server is enough); MAPS: the maps to play, MINUTES: how long.
const { launch, newPage, check, done, BASE } = require('./lib.cjs')
const MAPS = (process.env.MAPS || 'ngaunhien3,daorieng1').split(','), MINUTES = Number(process.env.MINUTES || 14)

/** Steps the match for some minutes; what waits with setTimeout waits for the stepped time. */
function setUp() {
    const scene = window.__gameScene, game = scene.game
    game.loop.stop()
    let now = game.loop.time || performance.now(), nextId = 1e9, timers = []
    const clear = window.clearTimeout.bind(window)
    window.setTimeout = (run, wait = 0) => { timers.push({ id: ++nextId, due: now + wait, run }); return nextId }
    window.clearTimeout = id => { timers = timers.filter(timer => timer.id !== id); if (id < 1e9) clear(id) }
    const start = now
    window.play = seconds => {
        const began = performance.now()
        for (let i = 0; i < seconds * 60; i++) {
            now += 1000 / 60
            game.loop.delta = 1000 / 60
            game.loop.time = now
            for (const timer of timers.filter(timer => timer.due <= now).sort((a, b) => a.due - b.due)) {
                if (!timers.includes(timer)) continue
                timers.splice(timers.indexOf(timer), 1)
                timer.run()
            }
            game.scene.update(now, 1000 / 60)
        }
        const count = list => list.filter(object => object.active).reduce((counts, object) => {
            const name = object.constructor.name.replace(/^_/, '')
            counts[name] = (counts[name] ?? 0) + 1
            return counts
        }, {})
        return {
            at: Math.round((now - start) / 60_000 * 10) / 10, msPerStep: Math.round((performance.now() - began) / seconds / 60 * 100) / 100,
            factions: scene.gamePhysics.factions.filter(faction => faction && faction.factionId > 0).map(({ factionId, units, buildings }) => {
                const { wood, gold, meat } = scene.gameStateOf(factionId), castle = buildings.getChildren().find(one => one.constructor.name.endsWith('Castle'))
                const soldiers = units.getChildren().filter(unit => unit.active && unit.getUnitType() !== 'PAWN')
                return { factionId, units: count(units.getChildren()), buildings: count(buildings.getChildren()), stock: [wood, gold, meat], castle: castle?.getHp() ?? 0,
                    away: castle ? soldiers.filter(unit => Math.hypot(unit.x - castle.x, unit.y - castle.y) > 1200).length : 0 }
            }),
            result: document.querySelector('.match-result h1')?.textContent
        }
    }
}

async function main() {
    const browser = await launch()
    try {
        for (const name of MAPS) {
            const page = await newPage(browser), errors = []
            page.on('pageerror', error => errors.push(error.message))
            await page.goto(`${BASE}?map=${name}`)
            await page.waitForFunction(() => window.__gameScene?.gameMap && window.__gameScene.gameState?.castle, null, { timeout: 5 * 60_000 })
            await page.evaluate(setUp)
            const states = []
            for (let minute = 0; minute <= MINUTES; minute++) {
                const state = await page.evaluate(() => window.play(60))
                states.push(state)
                if (process.env.SHOW) {
                    console.log(`--- ${state.at} min, ${state.msPerStep} ms/step ${state.result ?? ''}`)
                    for (const faction of state.factions) console.log(JSON.stringify(faction))
                }
                if (state.result) break
            }
            const computers = states.map(({ factions }) => factions.filter(({ factionId }) => factionId > 1))
            const total = counts => Object.values(counts).reduce((sum, count) => sum + count, 0)
            check(`${name}: nobody has test buildings at the start`, states[0].factions[0].buildings.Barracks === undefined && total(states[0].factions[0].buildings) === 1)
            check(`${name}: every computer builds and trains`, computers[4].every(({ units, buildings }) => total(buildings) >= 3 && total(units) >= 10),
                JSON.stringify(computers[4].map(({ units, buildings }) => [total(units), total(buildings)])))
            check(`${name}: they attack`, computers.some(factions => factions.some(({ away }) => away >= 6)))
            const last = states.at(-1).factions
            check(`${name}: a castle was hit`, last.some(({ castle }) => castle < 10000), JSON.stringify(last.map(({ castle }) => castle)))
            check(`${name}: no errors`, errors.length === 0, errors.slice(0, 3).join(' | '))
            await page.close()
        }
    } finally { await browser.close() }
    done()
}
main().then(() => process.exit()).catch(error => { console.error(error); process.exit(1) })
