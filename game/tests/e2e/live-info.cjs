// The entity info panel follows its entity live: a gold mine's gold left drops while a pawn mines it, a unit's HP
// drops when it is hit, and a building's training tab follows the faction's resources, all without a new click.
// Offline game, no database needed. Run: PLAYWRIGHT_CORE=... node game/tests/e2e/live-info.cjs (server on GAME_URL).
const { launch, newPage, check, done } = require('./lib.cjs')
const BASE = process.env.GAME_URL || 'http://127.0.0.1:9400/'

/** Text of the panel's live meter of that kind ("hp" or "resource"), e.g. "1.200 / 1.500". */
const meterText = (page, live) => page.evaluate(live =>
    document.querySelector(`.entity-info-overlay .entity-info-meter[data-live="${live}"] strong`)?.textContent ?? null, live)
const first = text => Number(String(text).split('/')[0].replace(/\D/g, ''))

;(async () => {
    const browser = await launch()
    const page = await newPage(browser)
    await page.goto(`${BASE}?map=ngaunhien3&test=1`)
    await page.waitForFunction(() => window.__gameScene?.gameState && window.__gameScene.gamePhysics?.resources, null, { timeout: 120_000 })
    await page.waitForTimeout(1000)

    // Gold mine: open its panel, then send an own pawn to mine it.
    const opened = await page.evaluate(() => {
        const scene = window.__gameScene
        const me = scene.gameState.factionId
        // Class names are minified in the production build: a gold mine is the resource drawn with a gold texture.
        const golds = scene.gamePhysics.resources.getChildren()
            .filter(e => e.active && typeof e.getRemainResourceQuantity === 'function' && /gold/i.test(String(e.texture?.key)))
        const pawns = scene.children.list.filter(e => e.active && e.factionId === me && e.getUnitType?.() === 'PAWN')
        if (!golds.length || !pawns.length) return { golds: golds.length, pawns: pawns.length }
        const pawn = pawns[0]
        const gold = golds.reduce((a, b) => Math.hypot(a.x - pawn.x, a.y - pawn.y) < Math.hypot(b.x - pawn.x, b.y - pawn.y) ? a : b)
        window.__liveGold = gold
        scene.gameController.showEntityDetails(gold)
        pawn.onClick(gold)
        return { golds: golds.length, pawns: pawns.length }
    })
    check('map has a gold mine and an own pawn', opened.golds > 0 && opened.pawns > 0, JSON.stringify(opened))
    const panelNode = await page.evaluateHandle(() => document.querySelector('.entity-info-overlay > *'))
    const goldBefore = await meterText(page, 'resource')
    check('gold mine panel shows the gold left', goldBefore !== null, goldBefore)
    const dropped = await page.waitForFunction(before => {
        const text = document.querySelector('.entity-info-overlay .entity-info-meter[data-live="resource"] strong')?.textContent
        return text && text !== before
    }, goldBefore, { timeout: 90_000 }).then(() => true, () => false)
    const goldAfter = await meterText(page, 'resource')
    check('gold left drops while the pawn mines, without a new click', dropped && first(goldAfter) < first(goldBefore), `${goldBefore} -> ${goldAfter}`)
    const truth = await page.evaluate(() => Math.max(0, window.__liveGold.getRemainResourceQuantity()))
    check('panel matches the mine', first(await meterText(page, 'resource')) === truth, String(truth))
    check('panel was updated in place, not rebuilt', await page.evaluate(node => node.isConnected, panelNode))

    // Unit: open an own unit's panel, hit it, the HP number follows.
    const hpBefore = await page.evaluate(() => {
        const scene = window.__gameScene
        const unit = scene.children.list.find(e => e.active && e.factionId === scene.gameState.factionId && e.getUnitType)
        window.__liveUnit = unit
        scene.gameController.showEntityDetails(unit)
        return unit.getHp()
    })
    const unitText = await meterText(page, 'hp')
    check('unit panel shows its HP', first(unitText) === Math.max(0, hpBefore), unitText)
    await page.evaluate(() => window.__liveUnit.applyNetworkDamage(3))
    await page.waitForTimeout(300)
    const unitAfter = await meterText(page, 'hp')
    check('unit HP drops on the panel when hit', first(unitAfter) === Math.max(0, hpBefore - 3), `${unitText} -> ${unitAfter}`)

    // A building that trains units: its training tab follows the faction's resources.
    const trainer = await page.evaluate(() => {
        const scene = window.__gameScene
        const me = scene.gameState.factionId
        const building = scene.children.list.find(e => e.active && e.factionId === me && e.getSpawnableUnitTypes?.().length)
        if (building) scene.gameController.showEntityDetails(building)
        return building ? building.getSpawnableUnitTypes().join(",") : null
    })
    check('own training building panel opens', trainer !== null, String(trainer))
    await page.getByRole('tab', { name: 'Huấn luyện' }).click()
    const unitPanel = page.locator('.entity-info-unit-panel')
    check('no unit panel before a unit is chosen', !await unitPanel.isVisible())
    const choice = page.locator('.entity-info-choice').first()
    await choice.click()
    const [main, side] = await Promise.all([page.locator('.entity-info-group > .entity-info').first().boundingBox(), unitPanel.boundingBox()])
    check('the chosen unit has its own panel beside the building', side && side.x + side.width <= main.x, JSON.stringify({ main, side }))
    await page.evaluate(() => { window.__gameScene.gameState.gold = 0 })
    await page.waitForTimeout(300)
    const blocked = await page.locator('.entity-info-training-status').innerText()
    check('training tab shows missing gold once the gold is gone', /Thiếu \S+ vàng/.test(blocked), JSON.stringify(blocked))
    check('train button is disabled without gold', await page.locator('.entity-info-train-button').isDisabled())
    await page.evaluate(() => { window.__gameScene.gameState.gold = 10_000 })
    await page.waitForTimeout(300)
    const freed = await page.locator('.entity-info-training-status').innerText()
    check('missing gold line goes away when gold comes back', !/vàng/.test(freed), JSON.stringify(freed))
    check('training tab stays open while it refreshes', await page.getByRole('tab', { name: 'Huấn luyện' }).getAttribute('aria-selected') === 'true')

    await page.getByRole('tab', { name: 'Thông tin' }).click()
    check('the unit panel goes with the training tab', !await unitPanel.isVisible())
    await page.getByRole('tab', { name: 'Huấn luyện' }).click()
    check('and comes back with it', await unitPanel.isVisible())
    await choice.click()
    check('a second click on the unit closes its panel', !await unitPanel.isVisible())

    await browser.close()
    done()
})().catch(error => { console.error(error); process.exitCode = 1 })
