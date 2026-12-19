// A signed-in player's won solo match shows in the history with a replay link, but is no win in the stats (a match
// needs two players to count); two seeded matches against another player fill the stats; 20 per page, "Tải thêm"
// for the rest; a guest is asked to log in. Needs DATABASE_URL (the database the server writes to).
const { BASE, launch, newPage, check, done, startSoloMatch, destroyOtherCastlesAt, query } = require('./lib.cjs')

const text = locator => locator.allInnerTexts()
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/** A finished match with two players at once: the user at slot 1 with `result`, a stranger at slot 2. */
async function seedMatch(userId, result, opponent, startedAt) {
    const { insertId } = await query(
        "INSERT INTO matches (room, map, layout, seed, game_version, started_at, ended_at, turns, status) VALUES ('seed', 'ngaunhien3', 0, 1, 'seed', ?, ?, 600, 'finished')",
        [startedAt, new Date(startedAt.getTime() + 125_000)])
    await query("INSERT INTO match_players (match_id, slot, user_id, display_name, result) VALUES (?, 1, ?, 'Người Xem', ?), (?, 2, NULL, 'Đối thủ', ?)",
        [insertId, userId, result, insertId, opponent])
}

;(async () => {
    const browser = await launch()
    const page = await newPage(browser)
    const registered = await page.request.post(BASE + 'api/register', { data: { username: 'h' + Date.now().toString(36), password: 'matkhau123', displayName: 'Người Xem' } })
    const { user } = await registered.json()
    await startSoloMatch(page, 'his' + Date.now().toString(36))
    const turn = await page.evaluate(() => Math.ceil((window.__gameScene.online.currentTurn + 30) / 10) * 10)
    await destroyOtherCastlesAt(page, turn)
    await page.waitForFunction(() => window.__gameScene.online.savedId !== undefined, null, { timeout: 120_000 })

    // The solo match is listed, with its replay, but does not count.
    await page.goto(BASE + '?history')
    await page.locator('.history-row').first().waitFor({ timeout: 15_000 })
    let stats = await text(page.locator('.history-stat-value'))
    check('solo match: stats stay 0 and no rate', same(stats, ['0', '0', '0', '–']), JSON.stringify(stats))
    check('row says won', (await page.locator('.history-result').first().innerText()) === 'Thắng')
    check('row names the map', (await page.locator('.history-map').first().innerText()).includes('Đất liền 3'))
    check('replay link', /\?replay=\d+$/.test(await page.getByRole('link', { name: 'Xem lại' }).first().getAttribute('href')))
    check('no "load more" for one match', await page.getByRole('button', { name: 'Tải thêm' }).isHidden())

    // A win and a loss against another player, then 20 matches left early: 23 rows in all, 22 count.
    const now = Date.now()
    for (let i = 0; i < 20; i++) await seedMatch(user.id, 'left', 'win', new Date(now - 24 * 60 * 60_000 + i * 1000))
    await seedMatch(user.id, 'win', 'lose', new Date(now - 60 * 60_000))
    await seedMatch(user.id, 'lose', 'win', new Date(now - 30 * 60_000))
    await page.reload()
    await page.locator('.history-row').first().waitFor({ timeout: 15_000 })
    stats = await text(page.locator('.history-stat-value'))
    check('stats: 22 matches, 1 win, 1 loss, 50%', same(stats, ['22', '1', '1', '50%']), JSON.stringify(stats))
    check('first page is 20 rows', await page.locator('.history-row').count() === 20)
    const more = page.getByRole('button', { name: 'Tải thêm' })
    await more.click()
    await page.waitForFunction(() => document.querySelectorAll('.history-row').length === 23, null, { timeout: 10_000 })
    check('"Tải thêm" adds the last 3 rows and goes away', await more.isHidden())
    const results = await text(page.locator('.history-result'))
    check('newest first, each result named', same([results[0], results[1], results[22]], ['Thua', 'Thắng', 'Thắng']) && results.filter(r => r === 'Rời trận').length === 20, JSON.stringify(results))
    const duration = await page.locator('.history-map').nth(1).innerText()
    check('duration as mm:ss', /· 02:05$/.test(duration), duration)

    // A guest is asked to log in; closing the dialog leaves a message.
    const guest = await newPage(browser)
    await guest.goto(BASE + '?history')
    const dialog = guest.getByRole('dialog')
    await dialog.waitFor({ timeout: 10_000 })
    check('a guest is asked to log in', (await dialog.getByRole('button', { name: 'Đăng nhập', exact: true }).count()) > 0 && await guest.locator('.history-row').count() === 0)
    await dialog.getByRole('button', { name: 'Đóng' }).click()
    await guest.getByText('Hãy đăng nhập để xem lịch sử trận.').waitFor({ timeout: 5_000 })
    check('closed without logging in: told to log in', await guest.locator('.history-stats').count() === 0)

    // A server without a database (the API answers 503 NO_DATABASE): a message, not the login dialog.
    const bare = await newPage(browser)
    await bare.route('**/api/**', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"NO_DATABASE"}' }))
    await bare.goto(BASE + '?history')
    await bare.getByText('Server chưa có cơ sở dữ liệu').waitFor({ timeout: 10_000 })
    check('no database: told so, no login dialog', await bare.getByRole('dialog').count() === 0 && await bare.locator('.history-list').count() === 0)

    // Nothing played yet: "Tạo phòng" opens a new room on the default map, like the menu's button.
    const fresh = await newPage(browser)
    await fresh.request.post(BASE + 'api/register', { data: { username: 'e' + Date.now().toString(36), password: 'matkhau123' } })
    await fresh.goto(BASE + '?history')
    const create = fresh.getByRole('link', { name: 'Tạo phòng' })
    await create.waitFor({ timeout: 10_000 })
    const href = await create.getAttribute('href')
    check('empty history: "Tạo phòng" links to a new room', /^\?map=ngaunhien3&online=[a-z2-9]{6}$/.test(href), href)
    await create.click()
    await fresh.waitForURL(/[?&]online=[a-z2-9]{6}/, { timeout: 10_000 })
    await fresh.getByRole('button', { name: 'Bắt đầu trận' }).waitFor({ timeout: 5 * 60_000 })
    check('it opens the room', true === await fresh.getByRole('button', { name: 'Bắt đầu trận' }).isVisible())

    // The link on the menu leads here.
    await page.goto(BASE)
    await page.getByRole('button', { name: 'Lịch sử trận' }).click()
    await page.waitForURL(/\?history$/)
    check('menu link opens the history', await page.locator('.history-title').isVisible())
    await browser.close()
    done()
})().catch(error => { console.error(error); process.exit(1) })
