// Every unit a building can make leaves the building and then goes where it is sent. Plays the real game offline,
// stepped by hand without drawing. GAME_URL: a page of the game (the dev server is enough, no game server needed); MAPS: the maps
// to try, by name (ngaunhien3 has ponds besides the sea, songngoi1 has fish of its own).
const { launch, newPage, check, done, BASE } = require('./lib.cjs')

function trainAll() {
    const scene = window.__gameScene, game = scene.game, map = scene.gameMap
    game.loop.stop()
    let now = game.loop.time || performance.now()
    const step = count => {
        for (; count > 0; count--) {
            now += 1000 / 60
            game.loop.delta = 1000 / 60
            game.loop.time = now
            game.scene.update(now, 1000 / 60)
        }
    }
    step(30)
    const state = scene.gameState
    for (const key of Object.keys(state)) if (/Capacity$/.test(key)) state[key].max = 999
    state.gold = state.wood = state.meat = 1e6
    const resting = unit => !unit.unitState.constructor.name.includes('MoveState')
    const until = (done, seconds) => { for (let i = 0; i < seconds * 10 && !done(); i++) step(6) }
    /** A fish goes into the water and comes ashore again. */
    const swim = unit => {
        const land = map.layers.land.grid, home = { x: unit.x, y: unit.y }
        const isWater = cell => land.level[cell] < 0
        let water, nearest = Infinity
        for (let cell = 0; cell < land.size; cell++) {
            const x = (cell % map.width + 0.5) * map.cellSize, y = (Math.floor(cell / map.width) + 0.5) * map.cellSize
            const far = Math.hypot(x - home.x, y - home.y)
            if (isWater(cell) && far < nearest && map.canReach(home.x, home.y, x, y, 'amphibious')) { nearest = far; water = { x, y } }
        }
        const go = to => {
            scene.gameController.executeMove([unit], to.x, to.y)
            until(() => resting(unit), 60)
            return Math.round(Math.hypot(unit.x - to.x, unit.y - to.y))
        }
        return { toWater: go(water), inWater: isWater(map.cellAt(unit.x, unit.y)), ashore: go(home) }
    }
    const results = [], seen = new Set()
    for (const building of [...scene.gamePhysics.factions[1].buildings.getChildren()]) {
        for (const type of building.getSpawnableUnitTypes()) {
            if (seen.has(type)) continue
            seen.add(type)
            const unit = building.spawnUnit(type)
            if (typeof unit === 'string') { results.push({ type, refused: unit }); continue }
            const layer = unit.getMovementLayer()
            const open = () => !layer || map.layers[layer].grid.walkable[map.cellAt(unit.x, unit.y)] === 1
            until(() => resting(unit), 15)
            const out = open()
            // The farthest of the places 250 px around that the unit has a way to.
            let goal, length = 0
            for (let k = 0; k < 16; k++) {
                const x = unit.x + Math.cos(k * Math.PI / 8) * 250, y = unit.y + Math.sin(k * Math.PI / 8) * 250
                const end = layer ? map.findPath(unit.x, unit.y, x, y, layer, false).at(-1) : { x, y }
                const far = end ? Math.hypot(end.x - unit.x, end.y - unit.y) : 0
                if (far > length) { goal = end; length = far }
            }
            if (goal) scene.gameController.executeMove([unit], goal.x, goal.y)
            until(() => resting(unit), 30)
            results.push({ type, layer: layer ?? 'air', out, sent: Math.round(length),
                off: goal ? Math.round(Math.hypot(unit.x - goal.x, unit.y - goal.y)) : -1,
                swim: layer === 'amphibious' ? swim(unit) : undefined })
            unit.destroy()
        }
    }
    return results
}

async function main() {
    const browser = await launch()
    try {
        for (const name of (process.env.MAPS || 'ngaunhien3,songngoi1').split(',')) {
            const page = await newPage(browser)
            await page.goto(`${BASE}?map=${name}&test=1`)
            await page.waitForFunction(() => window.__gameScene?.gameMap && window.__gameScene.gameState?.castle, null, { timeout: 5 * 60_000 })
            const results = await page.evaluate(trainAll)
            check(`${name}: units of every building`, results.length >= 20, `(${results.length})`)
            const fish = results.filter(r => r.swim)
            check(`${name}: fish`, fish.length === 3, `(${fish.length})`)
            for (const { type, swim } of fish)
                check(`${name}: ${type} swims and comes ashore`, swim.toWater <= 10 && swim.inWater && swim.ashore <= 10, JSON.stringify(swim))
            for (const r of results)
                check(`${name}: ${r.type} leaves its building and goes where it is sent`, r.out && r.sent >= 100 && r.off >= 0 && r.off <= 10, JSON.stringify(r))
        }
    } finally { await browser.close() }
    done()
}
main().catch(error => { console.error(error); process.exit(1) })
