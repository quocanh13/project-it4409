// Two players in one match, whose orders are given as a click gives them (GameController), not sent straight to the
// network: both pages must stay the same match. GAME_URL: a page of the game; GAME_SERVER: the ws address of the
// game server when it is not the one that serves the page (the dev server).
const { launch, newPage, check, done, BASE } = require('./lib.cjs')
const SERVER = process.env.GAME_SERVER ? `&server=${encodeURIComponent(process.env.GAME_SERVER)}` : ''

/** Clicks an entity with units selected, as GameController does when the mouse goes up on it. */
function act(what) {
    const scene = window.__gameScene, { gameController: controller, online } = scene
    const all = [...online.entities.values()].filter(entity => entity.active)
    const named = (name, own) => all.filter(entity => entity.constructor.name.endsWith(name) && (own === undefined || (entity.factionId === online.you) === own))
    const units = types => all.filter(entity => entity.unitState && entity.factionId === online.you && types.includes(entity.getUnitType()))
    const near = (list, to) => list.sort((a, b) => Math.hypot(a.x - to.x, a.y - to.y) - Math.hypot(b.x - to.x, b.y - to.y))[0]
    const castle = named('Castle', true)[0]
    const click = (selected, entity) => {
        controller.setSelection(selected)
        controller.lastClick = undefined
        controller.clickEntity(entity)
        return selected.length
    }
    const soldiers = units(['WARRIOR', 'ARCHER', 'PADDLE_SHARK', 'BOMB_FISH', 'HARPOON_SHARK'])
    const fighters = soldiers.filter(unit => !unit.getBoat())
    const { gameMap } = scene
    /** Places a building as a click on the map does, at the first place that `fits`. */
    const build = (type, fits = () => true) => {
        for (let radius = 200; radius < 700; radius += 40) for (let k = 0; k < 24; k++) {
            const x = castle.x + Math.cos(k * Math.PI / 12) * radius, y = castle.y + Math.sin(k * Math.PI / 12) * radius
            if (!fits(x, y)) continue
            const sent = online.queue.length
            controller.selectedBuilding = type
            controller.tryPlaceBuilding(x, y)
            controller.selectedBuilding = undefined
            if (online.queue.length > sent) return 1
        }
        return 0
    }
    const train = (name, type) => {
        const building = named(name, true).find(one => one.isBuilt())
        if (building) online.train(building, type)
        return building ? 1 : 0
    }
    const boat = named('Boat', true)[0]
    const shore = boat && gameMap.nearestStand(castle.x, castle.y + castle.getHeight(), 'land', 500)
    switch (what) {
        case 'wood': return click(units(['PAWN']), near(named('Tree'), castle))
        case 'gold': return click(units(['PAWN']).slice(0, 1), near(named('Gold'), castle))
        case 'attack': return click(soldiers, near(named('Castle', false), castle))
        case 'attackAgain': return fighters[0] ? click(fighters, near(named('Castle', false).concat(named('Shark', false)), fighters[0])) : 0
        case 'fishHut': return build('FISH_HUT', (x, y) => gameMap.nearestStand(x, y, 'water', 150))
        case 'barracks': return build('BARRACKS')
        case 'trainBoat': return train('FishHut', 'BOAT')
        case 'train': return train('Barracks', 'WARRIOR')
        case 'board': return boat ? click(units(['WARRIOR', 'ARCHER']), boat) : 0
        case 'sail': if (boat) controller.moveGroup([boat], boat.x + 250, boat.y + 250); return boat ? 1 : 0
        case 'land': if (boat) controller.moveGroup([boat], shore.x, shore.y); return boat ? 1 : 0
        case 'showUnit': document.querySelector('.game-hud-show-unit').click(); return 1
    }
    return 0
}

async function main() {
    const browser = await launch()
    try {
        const url = `${BASE}?map=daorieng1&online=click${Date.now().toString(36)}${SERVER}`
        const pages = [await newPage(browser), await newPage(browser)]
        const [host, guest] = pages
        await host.goto(url)
        const start = host.getByRole('button', { name: 'Bắt đầu trận' })
        await start.waitFor({ timeout: 5 * 60_000 })
        await guest.goto(url)
        const ready = guest.getByRole('button', { name: /sẵn sàng/i }).first()
        await ready.waitFor({ timeout: 5 * 60_000 })
        await ready.click()
        await host.waitForTimeout(1500)
        await start.click()
        for (const page of pages) {
            await page.waitForFunction(() => window.__gameScene?.online?.started, null, { timeout: 60_000 })
            await page.evaluate(() => {
                const online = window.__gameScene.online, begin = online.beginTurn.bind(online)
                window.digests = {}
                const resources = () => [...online.entities.values()].filter(entity => entity.active && /(Sheep|Pig|Tree|Gold)$/.test(entity.constructor.name))
                    .map(entity => `${entity.constructor.name.replace(/^_/, '')}@${entity.x},${entity.y}`)
                const known = new Set(resources())
                // The ones that came to the map since, by kind.
                window.fresh = {}
                online.beginTurn = n => {
                    if (n % 5 === 0) {
                        const all = resources()
                        window.digests[n] = `${online.digest()} ${all}`
                        for (const one of all) {
                            if (known.has(one)) continue
                            known.add(one)
                            const kind = one.split('@')[0]
                            window.fresh[kind] = (window.fresh[kind] ?? 0) + 1
                        }
                    }
                    return begin(n)
                }
            })
        }
        const given = {}
        let aboard = 0
        for (const what of ['wood', 'fishHut', 'attack', 'barracks', 'gold', 'attackAgain', 'train', 'trainBoat', 'attackAgain', 'trainBoat', 'train',
            'attackAgain', 'board', 'attackAgain', 'board', 'sail', 'land', 'attackAgain']) {
            // The wood for a boat and the boat itself come in real time, which a busy computer stretches.
            for (let tries = 0; what === 'board' && !given.board && tries < 25; tries++) {
                const afloat = await Promise.all(pages.map(page => page.evaluate(() => {
                    const { online } = window.__gameScene
                    return [...online.entities.values()].some(entity => entity.active && entity.factionId === online.you && entity.constructor.name.endsWith('Boat'))
                })))
                if (afloat.every(Boolean)) break
                for (const [i, page] of pages.entries()) if (!afloat[i]) given.trainBoat += await page.evaluate(act, 'trainBoat')
                await host.waitForTimeout(5000)
            }
            for (const page of pages) given[what] = (given[what] ?? 0) + await page.evaluate(act, what)
            // Only one of the players looks at the units over the buildings.
            if (what === 'board') await host.evaluate(act, 'showUnit')
            await host.waitForTimeout(6000)
            aboard = Math.max(aboard, await host.evaluate(() => [...window.__gameScene.online.entities.values()].filter(entity => entity.active && entity.getBoat?.()).length))
        }
        check('units got on a boat', aboard > 0, `(${aboard})`)
        check('every kind of order was given', Object.values(given).every(count => count > 0), JSON.stringify(given))
        const [a, b] = await Promise.all(pages.map(page => page.evaluate(() => ({
            digests: window.digests, fresh: window.fresh, desync: window.__gameScene.online.desync,
            castles: [...window.__gameScene.online.entities.values()].filter(entity => entity.active && entity.constructor.name.endsWith('Castle')).length
        }))))
        const turns = Object.keys(a.digests).filter(turn => turn in b.digests)
        const different = turns.filter(turn => a.digests[turn] !== b.digests[turn])
        check('both pages play the same match', turns.length > 50 && different.length === 0, `(${turns.length} turns, ${different.length} differ, first ${different[0] ?? '-'})`)
        check('new animals, trees and golds came to the map', (a.fresh.Sheep || a.fresh.Pig) > 0 && a.fresh.Tree > 0 && a.fresh.Gold > 0, JSON.stringify([a.fresh, b.fresh]))
        check('the server saw no desync', a.desync === undefined && b.desync === undefined, `(${a.desync}, ${b.desync})`)
        console.log('castles', a.castles, b.castles)
    } finally { await browser.close() }
    done()
}
main().then(() => process.exit()).catch(error => { console.error(error); process.exit(1) })
