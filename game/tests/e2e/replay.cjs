// A recorded match replays to the same end: the replay's digest at its last turn matches the match's. The viewer
// is a spectator: no result screen (a banner names the winners), nothing sent to the game server, no new match.
const { launch, newPage, check, done, startSoloMatch, destroyOtherCastlesAt, orderMoves, storedReplay, query, BASE } = require('./lib.cjs')

/** Plays a solo match to its end (units are ordered about, then every castle but `keep`'s falls), opens its replay
 * from the result screen, and returns the page with the replay's id, the screen the match ended on and the sockets
 * the replay opened. `endFalls`: the replay is given the same fall of the castles (this script's stand-in for a
 * fight); without it the replay plays the recorded orders alone and the match is never decided. */
async function recordAndReplay(browser, keep, title, endFalls = true) {
    const page = await newPage(browser)
    const username = 'r' + Date.now().toString(36)
    await page.request.post(BASE + 'api/register', { data: { username, password: 'matkhau123' } })
    await startSoloMatch(page, 'rep' + Date.now().toString(36))
    const turn = await page.evaluate(() => Math.ceil((window.__gameScene.online.currentTurn + 40) / 10) * 10)
    await destroyOtherCastlesAt(page, turn, keep)
    const ordered = await orderMoves(page)
    check(title + ': orders were given to the units', ordered > 0, 'units ' + ordered)
    const replayLink = page.getByRole('link', { name: 'Xem lại' })
    await replayLink.waitFor({ timeout: 120_000 })
    const matchScreen = await page.locator('.match-result h1').innerText()
    const href = await replayLink.getAttribute('href')
    const id = Number(/^\?replay=(\d+)$/.exec(href)?.[1])
    check(title + ': result screen offers the replay', id > 0, href)
    // The orders are in the stored replay: it is the bundles of the match's log that the replay plays.
    const stored = await storedReplay(id)
    const moves = (stored?.turns ?? []).flatMap(([, bundle]) => bundle).filter(([slot, command]) => slot === 1 && command.type === 'move')
    check(title + ': the stored replay holds the recorded orders', moves.length >= 2 && stored.turns.length >= 2 && stored.end === turn,
        'turns with commands ' + stored?.turns.length + ', moves ' + moves.length + ', end ' + stored?.end + ' (asked ' + turn + ')')

    const matches = (await query('SELECT COUNT(*) AS n FROM matches'))[0].n
    const sockets = []
    page.on('websocket', socket => sockets.push(socket.url()))
    await replayLink.click()
    await page.waitForURL(/replay=\d+/)
    await page.waitForFunction(() => window.__gameScene?.online?.started, null, { timeout: 5 * 60_000 })
    // The same fall of the castles as in the match, then on to the end.
    if (endFalls) await destroyOtherCastlesAt(page, turn, keep)
    return { page, id, turn, username, matchScreen, matches, sockets }
}

;(async () => {
    const browser = await launch()

    // Slot 1 wins.
    {
        const { page, id, turn, username, matchScreen, matches, sockets } = await recordAndReplay(browser, 1, 'win')
        check('win: the match ended with the victory screen', matchScreen === 'Chiến thắng!', matchScreen)
        check('controls shown', await page.getByRole('button', { name: 'Tạm dừng' }).isVisible())
        check('speed x1 is chosen at first', (await page.getByRole('button', { name: 'x1' }).getAttribute('aria-pressed')) === 'true')
        const shown = await page.locator('.replay-time').innerText()
        check('progress shows the time and the turn', /^\d\d:\d\d \/ \d\d:\d\d · lượt \d+\/\d+$/.test(shown) && shown.endsWith('/' + turn), shown)

        // Pausing holds the match on its turn; going forward on the bar moves it on, still paused.
        await page.getByRole('button', { name: 'Tạm dừng' }).click()
        await page.getByRole('button', { name: 'Phát' }).waitFor({ timeout: 5_000 })
        await page.waitForTimeout(600)
        const held = await page.evaluate(() => window.__gameScene.online.currentTurn)
        await page.waitForTimeout(1500)
        check('paused: the turn does not move', (await page.evaluate(() => window.__gameScene.online.currentTurn)) === held, 'turn ' + held)
        const target = Math.min(held + 15, turn - 5)
        await page.locator('.replay-progress').evaluate((bar, value) => { bar.value = String(value); bar.dispatchEvent(new Event('change')) }, target)
        await page.waitForFunction(turn => window.__gameScene.online.currentTurn >= turn, target, { timeout: 30_000 })
        await page.waitForTimeout(1000)
        const held2 = await page.evaluate(() => window.__gameScene.online.currentTurn)
        check('seek forward while paused: on to the turn, then it holds', held2 >= target && held2 <= target + 1, 'turn ' + held2 + ', asked ' + target)
        await page.getByRole('button', { name: 'Phát' }).click()

        await page.getByRole('button', { name: 'x8' }).click()
        check('x8 is chosen', (await page.getByRole('button', { name: 'x8' }).getAttribute('aria-pressed')) === 'true')
        await page.locator('.replay-verdict[data-exact="true"]').waitFor({ timeout: 5 * 60_000 })
        // The digest at the end covers what the recorded orders did: it is the match's own.
        check('replay ends exactly as the match', (await page.locator('.replay-verdict').innerText()).includes('khớp'))
        check('no result screen for a spectator', (await page.locator('.match-result').count()) === 0)
        const banner = await page.locator('.replay-end').innerText()
        check('end banner names the winner (slot 1: the account)', banner.includes(username) && !/Chiến thắng|Thất bại/.test(banner), banner)
        check('replay opened no WebSocket', sockets.length === 0, JSON.stringify(sockets))
        check('replay is no new match', (await query('SELECT COUNT(*) AS n FROM matches'))[0].n === matches)

        // Going back reopens the replay at that turn (?t=); the bar there starts at it.
        await page.locator('.replay-progress').evaluate(bar => { bar.value = '20'; bar.dispatchEvent(new Event('change')) })
        await page.waitForURL(/[?&]t=20(&|$)/, { timeout: 15_000 })
        await page.waitForFunction(() => window.__gameScene?.online?.started, null, { timeout: 5 * 60_000 })
        await page.waitForTimeout(500)
        const reopened = await page.evaluate(() => window.__gameScene.online.currentTurn)
        check('going back reopens at that turn', reopened >= 20 && reopened < turn, 'turn ' + reopened)
        await page.context().close()
    }

    // Slot 1 loses: still a banner naming who won, not a defeat screen.
    {
        const { page, banner } = await (async () => {
            const result = await recordAndReplay(browser, 2, 'loss')
            check('loss: the match ended with the defeat screen', result.matchScreen === 'Thất bại', result.matchScreen)
            await result.page.getByRole('button', { name: 'x8' }).click()
            await result.page.locator('.replay-verdict[data-exact="true"]').waitFor({ timeout: 5 * 60_000 })
            return { page: result.page, banner: await result.page.locator('.replay-end').innerText() }
        })()
        check('end banner names the winner (slot 2)', banner.includes('Người chơi 2') && !/Chiến thắng|Thất bại/.test(banner), banner)
        check('no result screen when the viewer\'s side lost', (await page.locator('.match-result').count()) === 0)
        await page.context().close()
    }

    // A replay that does not come to the match's end (as one of an older version of the game may not): once it has run
    // past its last turn it says so, instead of staying on its last turn with no word.
    {
        const result = await recordAndReplay(browser, 1, 'no end', false)
        await result.page.getByRole('button', { name: 'x8' }).click()
        await result.page.locator('.replay-verdict[data-exact="false"]').waitFor({ timeout: 5 * 60_000 })
        const verdict = await result.page.locator('.replay-verdict').innerText()
        check('a replay that never reaches a verdict warns', verdict.includes('phiên bản cũ'), verdict)
        const banner = await result.page.locator('.replay-end').innerText()
        check('its banner does not name a winner', banner.includes('Không xác định được người thắng'), banner)
        await result.page.context().close()
    }
    await browser.close()
    done()
})().catch(error => { console.error(error); process.exit(1) })
