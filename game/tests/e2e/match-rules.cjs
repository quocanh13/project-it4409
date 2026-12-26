// Rules of a match: orders, attacks, what units do on their own, castles, building, training, boats. Plays the real game offline, stepped by
// hand without drawing. GAME_URL: a page of the dev server (the building sizes are read from its modules).
const { launch, newPage, check, done, BASE } = require('./lib.cjs')

/** Steps the game by hand; what waits with setTimeout waits for the stepped time. */
function setUp() {
    const scene = window.__gameScene, game = scene.game
    game.loop.stop()
    console.log = () => {}
    let now = game.loop.time || performance.now(), nextId = 1e9, timers = []
    const clear = window.clearTimeout.bind(window)
    window.setTimeout = (run, wait = 0) => { timers.push({ id: ++nextId, due: now + wait, run }); return nextId }
    window.clearTimeout = id => { timers = timers.filter(timer => timer.id !== id); if (id < 1e9) clear(id) }
    const runTimers = () => {
        for (const timer of timers.filter(timer => timer.due <= now).sort((a, b) => a.due - b.due)) {
            if (!timers.includes(timer)) continue
            timers.splice(timers.indexOf(timer), 1)
            timer.run()
        }
    }
    const units = faction => scene.gamePhysics.factions[faction].units.getChildren()
    const find = (list, name) => list.find(object => object.active && object.constructor.name.endsWith(name))
    const classOf = type => scene.gamePhysics.getAllUnits().find(unit => unit.getUnitType() === type).constructor
    window.T = {
        scene, map: scene.gameMap, state: scene.gameState, units, find,
        run(seconds, each) {
            for (let i = 0; i < seconds * 60; i++) {
                now += 1000 / 60
                game.loop.delta = 1000 / 60
                game.loop.time = now
                runTimers()
                game.scene.update(now, 1000 / 60)
                each?.()
            }
        },
        stateOf: unit => unit.active ? unit.unitState.constructor.name.replace(/^_/, '') : 'dead',
        buildings: faction => scene.gamePhysics.factions[faction].buildings.getChildren(),
        castle: faction => find(scene.gamePhysics.factions[faction].buildings.getChildren(), 'Castle'),
        classes: { WARRIOR: classOf('WARRIOR'), ARCHER: classOf('ARCHER'), PAWN: classOf('PAWN') },
        /** Resources and capacity are no matter. */
        rich(faction = 1) {
            const state = scene.gameStateOf(faction)
            state.wood = state.gold = state.meat = 1e6
            for (const type of ['ARCHER', 'WARRIOR', 'MONK', 'PAWN', 'BAT', 'TROLL', 'BOMB_FISH']) state.CAPACITY_MAP[type].max = 1000
        },
        /** A unit of any kind, made by the building that trains it. */
        make(type, x, y, faction = 1) {
            T.rich()
            const building = T.buildings(1).find(one => one.getSpawnableUnitTypes().includes(type))
            const factionId = building.factionId
            building.factionId = faction
            const unit = building.createUnit(type)
            building.factionId = factionId
            unit.setPosition(x, y)
            return unit
        },
        /** The place nearest to a castle where a building can stand; `far`: at least this far from it. */
        site(type, castle, far = 0) {
            let at, least = Infinity
            for (let dx = -1600; dx <= 1600; dx += 32) for (let dy = -1600; dy <= 1600; dy += 32) {
                const away = Math.hypot(dx, dy)
                if (away < far || away >= least || scene.gameController.siteProblem(type, castle.x + dx, castle.y + dy, castle.factionId)) continue
                at = { x: castle.x + dx, y: castle.y + dy }; least = away
            }
            return at
        },
        clear: () => scene.gamePhysics.getAllUnits().forEach(unit => unit.destroy()),
        /** The nearest point to `near` with `radius` open cells of low ground all around. */
        open(near, radius = 3) {
            const { map } = window.T, grid = map.layers.land.grid
            let best, least = Infinity
            for (let y = radius; y < map.height - radius; y++) for (let x = radius; x < map.width - radius; x++) {
                const at = map.cellToWorld(x, y), far = Math.hypot(at.x - near.x, at.y - near.y)
                if (far >= least) continue
                let ok = true
                for (let dy = -radius; ok && dy <= radius; dy++) for (let dx = -radius; ok && dx <= radius; dx++)
                    ok = grid.isOpenAt(x + dx, y + dy, 0)
                if (ok) { best = at; least = far }
            }
            return best
        }
    }
    T.run(0.5)
}

const tests = {
    'a click on a target gives each selected unit its order once': async () => {
        const unit = T.units(1).find(unit => unit.getUnitType() === 'WARRIOR')
        let orders = 0
        const onClick = unit.onClick.bind(unit)
        unit.onClick = target => { orders++; onClick(target) }
        T.scene.gameController.setSelection([unit])
        T.scene.gameController.clickEntity(T.castle(2))
        return { ok: orders === 1, orders }
    },
    'ordering a melee unit again after each hit makes it no faster': async () => {
        const castle = T.castle(2), hits = again => {
            T.clear()
            const at = T.open(castle), unit = new T.classes.WARRIOR(T.scene, at.x, at.y, 0, 1, 'BLUE')
            unit.onClick(castle)
            let hp = castle.getHp(), count = 0
            for (let i = 0; i < 60 && castle.getHp() === hp; i++) T.run(0.5)
            hp = castle.getHp()
            T.run(10, () => {
                if (castle.getHp() === hp) return
                hp = castle.getHp(); count++
                if (again) unit.onClick(castle)
            })
            return count
        }
        const normal = hits(false), again = hits(true)
        return { ok: normal > 0 && Math.abs(again - normal) <= 1, normal, again }
    },
    'ordering a ranged unit again after each shot makes it no faster': async () => {
        const castle = T.castle(2), shots = (again, move) => {
            T.clear()
            const at = T.open(castle), unit = new T.classes.ARCHER(T.scene, at.x, at.y, 0, 1, 'BLUE')
            let count = 0
            const launch = unit.launchProjectile.bind(unit)
            unit.launchProjectile = target => { count++; launch(target) }
            unit.onClick(castle)
            for (let i = 0; i < 60 && !count; i++) T.run(0.5)
            let seen = count
            const before = count
            T.run(15, () => {
                if (count === seen || !again) return
                seen = count
                if (move) unit.changeToMoveSate(unit.x, unit.y)
                unit.onClick(castle)
            })
            return count - before
        }
        const normal = shots(false), again = shots(true), moved = shots(true, true)
        return { ok: normal > 0 && Math.abs(again - normal) <= 1 && Math.abs(moved - normal) <= 1, normal, again, moved }
    },
    'an archer on a castle keeps its pace': async () => {
        const castle = T.castle(1)
        T.clear()
        const unit = new T.classes.ARCHER(T.scene, castle.x, castle.y, 0, 1, 'BLUE')
        unit.onClick(castle)
        T.run(1)
        const enemy = new T.classes.WARRIOR(T.scene, castle.x, castle.y + castle.getHeight() / 2 + 20, 0, 2, 'RED')
        enemy.takeDamage = () => false
        const shots = again => {
            let count = 0
            delete unit.launchProjectile
            const launch = unit.launchProjectile.bind(unit)
            unit.launchProjectile = target => { count++; launch(target) }
            unit.onClick(enemy)
            let seen = 0
            T.run(15, () => { if (again && count !== seen) { seen = count; unit.onClick(enemy) } })
            return count
        }
        const normal = shots(false), again = shots(true)
        return { ok: normal > 2 && Math.abs(again - normal) <= 1 && unit.isOnRangedBuilding(), normal, again }
    },
    'a player with a second castle plays on when the first falls': async () => {
        const { PLACEABLE_BUILDINGS } = await import('/src/game/configs/buildable.ts')
        const { scene, state } = T, first = T.castle(1), pawn = T.units(1).find(unit => unit.getUnitType() === 'PAWN')
        T.rich()
        const at = T.site('CASTLE', first, 500), built = scene.gameController.placeBuilding('CASTLE', at.x, at.y, 1)
        T.run(PLACEABLE_BUILDINGS.CASTLE.properties.BUILD_TIME + 1)
        const second = T.buildings(1).find(building => building !== first && building.constructor.name.endsWith('Castle'))
        const screen = () => document.querySelector('.match-result h1')?.textContent
        const { x, y } = T.open(first)
        pawn.setPosition(x, y)
        const tree = scene.gamePhysics.resources.getChildren().find(resource => resource.constructor.name.endsWith('Tree'))
        // The first castle falls while the pawn is on its way to it.
        pawn.changeToCarryingResourceState(tree, 7)
        T.run(0.5)
        const wood = state.wood
        first.destroy()
        let delivered
        T.run(60, () => { if (!delivered && state.wood > wood) delivered = Math.hypot(pawn.x - second.x, pawn.y - second.y) })
        const afterFirst = screen()
        pawn.changeToCarryingResourceState(tree, 7)
        second.destroy()
        T.run(1)
        return { ok: built === 'OK' && !afterFirst && delivered < 250 && screen() === 'Thất bại' && T.stateOf(pawn) === 'IdleState',
            built, afterFirst, delivered: Math.round(delivered), afterSecond: screen(), pawn: T.stateOf(pawn) }
    },
    'a tree does not grow back into a building, only once it is gone': async () => {
        const { scene } = T
        scene.gamePhysics.getAllUnits().forEach(unit => unit.destroy())
        const trees = scene.gamePhysics.resources.getChildren().filter(resource => resource.constructor.name.endsWith('Tree'))
        for (const tree of trees) {
            const x = tree.x, y = tree.y + tree.getHeight() / 2 + 20
            tree.active = false
            const fits = !scene.gameController.siteProblem('HOUSE1', x, y, 1)
            tree.active = true
            if (!fits) continue
            const free = trees.find(other => other !== tree && Math.hypot(other.x - x, other.y - y) > 600)
            tree.destroy(); free.destroy()
            const built = scene.gameController.placeBuilding('HOUSE1', x, y, 1)
            const house = T.buildings(1).at(-1)
            T.run(310)
            const under = tree.active, other = free.active
            house.destroy()
            T.run(310)
            return { ok: built === 'OK' && !under && other && tree.active, built, under, other, afterHouse: tree.active }
        }
        return { ok: false, reason: 'no tree to build on' }
    },
    'units count from their first moment to their last': async () => {
        const { state } = T, house = () => state.getTrainingAvailability('PAWN').capacity
        const own = type => T.units(1).filter(unit => unit.getUnitType() === type)
        const start = { ...house() }, pawns = own('PAWN').length
        const building = T.find(T.buildings(1), 'House1')
        state.wood = state.meat = 1e6
        let trained = 0
        while (typeof building.spawnUnit('PAWN') !== 'string') trained++
        const full = { ...house() }, alive = own('PAWN').length
        for (const pawn of own('PAWN')) pawn.destroy()
        return { ok: start.current === undefined && start.used === pawns && full.used === alive && alive === full.max && house().used === 0,
            start, pawns, trained, full, alive, end: house() }
    },
    'units walk to a boat, sail with it and go ashore': async () => {
        const { scene, map } = T, boat = T.find(T.units(1), 'Boat')
        T.units(1).filter(unit => unit !== boat).forEach(unit => unit.destroy())
        const shore = map.nearestStand(boat.x, boat.y, 'land', 3000), start = T.open(shore, 4)
        const units = Array.from({ length: 12 }, (_, i) => new T.classes.WARRIOR(scene, start.x - 60 + i % 4 * 40, start.y - 40 + Math.floor(i / 4) * 40, 0, 1, 'BLUE'))
        const aboard = () => units.filter(unit => T.stateOf(unit) === 'OnBoatState').length
        scene.gameController.setSelection(units)
        scene.gameController.clickEntity(boat)
        T.run(40)
        const full = aboard(), room = boat.availablePositions.length
        // To water as far as it gets, with everybody.
        const grid = map.layers.water.grid, here = grid.nearestWalkable(map.cellAt(boat.x, boat.y))
        let far, most = 0
        for (let i = 0; i < grid.size; i++) {
            if (!grid.canReach(here, i)) continue
            const at = map.cellToWorld(i % map.width, Math.floor(i / map.width)), away = Math.hypot(at.x - boat.x, at.y - boat.y)
            const land = map.nearestStand(at.x, at.y, 'land', 100)
            if (away > most && land && !map.canReach(land.x, land.y, start.x, start.y, 'water')) { most = away; far = { at, land } }
        }
        scene.gameController.executeMove([boat], far.at.x, far.at.y)
        let onLand = 0
        T.run(90, () => { if (!map.isWater(boat.x, boat.y)) onLand++ })
        const left = Math.round(Math.hypot(boat.x - far.at.x, boat.y - far.at.y)), still = aboard()
        scene.gameController.executeMove([boat], far.land.x, far.land.y)
        T.run(30)
        const landed = units.filter(unit => T.stateOf(unit) !== 'OnBoatState' && Math.hypot(unit.x - far.land.x, unit.y - far.land.y) < 300
            && map.layers.land.terrain[map.cellAt(unit.x, unit.y)] === 1).length
        return { ok: full === 10 && room === 0 && onLand === 0 && left < 60 && still === 10 && landed === 10 && aboard() === 0 && boat.availablePositions.length === 10,
            full, room, onLand, sailed: Math.round(most), left, still, landed }
    },
    'a boat can be attacked; who is aboard is safe until it sinks': async () => {
        const { scene, map } = T, boat = T.find(T.units(1), 'Boat')
        T.units(1).filter(unit => unit !== boat).forEach(unit => unit.destroy())
        const shore = map.nearestStand(boat.x, boat.y, 'land', 3000)
        boat.orderMove(shore.x, shore.y); T.run(30)
        const unit = new T.classes.WARRIOR(scene, shore.x, shore.y, 0, 1, 'BLUE')
        unit.orderTarget(boat); T.run(10)
        const aboard = T.stateOf(unit)
        const archer = new T.classes.ARCHER(scene, shore.x, shore.y, 0, 2, 'RED')
        const other = new T.classes.ARCHER(scene, shore.x, shore.y, 0, 2, 'RED')
        other.orderTarget(unit)
        const hp = boat.getHp()
        archer.orderTarget(boat); T.run(10)
        const hit = boat.getHp() < hp, safe = unit.isFullHp()
        boat.hp = 1; T.run(5)
        return { ok: aboard === 'OnBoatState' && hit && safe && !boat.active && unit.active && map.layers.land.terrain[map.cellAt(unit.x, unit.y)] === 1,
            aboard, hit, safe, sunk: !boat.active, saved: unit.active }
    },
    'a building stands near its own side and away from the others, and takes time': async () => {
        const { PLACEABLE_BUILDINGS } = await import('/src/game/configs/buildable.ts')
        const { scene, state } = T, controller = scene.gameController, own = T.castle(1), enemy = T.castle(2)
        T.rich()
        const fits = (castle, from, to) => {
            for (let r = from; r < to; r += 32) for (let k = 0; k < 32; k++) {
                const x = castle.x + Math.cos(k * Math.PI / 16) * r, y = castle.y + Math.sin(k * Math.PI / 16) * r
                if (controller.canPlace(PLACEABLE_BUILDINGS.HOUSE1, x, y)) return controller.placeBuilding('HOUSE1', x, y, 1)
            }
        }
        const atEnemy = fits(enemy, 200, 450), middle = fits(own, 1100, 1400)
        const before = state.getTrainingAvailability('PAWN').capacity.max, wood = state.wood
        const at = T.site('HOUSE1', own), near = controller.placeBuilding('HOUSE1', at.x, at.y, 1), house = T.buildings(1).at(-1)
        const paid = wood - state.wood, hp = house.getHp(), early = house.trainUnit('PAWN')
        const { BUILD_TIME } = PLACEABLE_BUILDINGS.HOUSE1.properties
        T.run(BUILD_TIME / 2)
        const half = house.getHp(), during = state.getTrainingAvailability('PAWN').capacity.max
        T.run(BUILD_TIME / 2 + 1)
        const after = state.getTrainingAvailability('PAWN').capacity.max
        return { ok: atEnemy === 'ENEMY_NEAR' && middle === 'FAR' && near === 'OK' && paid === 50 && early === 'UNBUILT' && hp < half && half < house.getMaxHp()
            && house.getHp() === house.getMaxHp() && during === before && after > before && house.trainUnit('PAWN') === 'OK',
            atEnemy, middle, near, paid, early, hp: [hp, half, house.getHp()], capacity: [before, during, after] }
    },
    'units are trained one after the other, for their price and time': async () => {
        const { UNIT_PROPERTIES } = await import('/src/game/configs/properties/units.ts')
        const { state } = T, barracks = T.find(T.buildings(1), 'Barracks'), { WARRIOR } = UNIT_PROPERTIES
        const count = () => T.units(1).filter(unit => unit.getUnitType() === 'WARRIOR').length
        const start = count(), used = () => state.getTrainingAvailability('WARRIOR').capacity.used
        state.wood = state.gold = 1000
        const usedBefore = used()
        const answers = Array.from({ length: 6 }, () => barracks.trainUnit('WARRIOR'))
        const paid = [1000 - state.wood, 1000 - state.gold], reserved = used() - usedBefore
        T.run(WARRIOR.TRAIN_TIME - 0.5); const early = count() - start
        T.run(1); const first = count() - start
        T.run(WARRIOR.TRAIN_TIME); const second = count() - start
        barracks.destroy()
        T.run(10)
        return { ok: answers.join() === 'OK,OK,OK,OK,OK,QUEUE' && paid.join() === [WARRIOR.WOOD * 5, WARRIOR.GOLD * 5].join() && reserved === 5
            && early === 0 && first === 1 && second === 2 && count() - start === 2 && used() - usedBefore === 2,
            answers, paid, reserved, early, first, second, end: count() - start, used: used() - usedBefore }
    },
    'an idle unit attacks who comes near, and goes back to its place': async () => {
        const { scene } = T, results = {}
        T.scene.gamePhysics.getAllUnits().forEach(unit => unit.destroy())
        const at = T.open({ x: T.castle(1).x, y: T.castle(1).y + 700 }, 5)
        for (const type of ['WARRIOR', 'ARCHER']) {
            const guard = new T.classes[type](scene, at.x, at.y, 0, 1, 'BLUE')
            const far = new T.classes.PAWN(scene, at.x + 130, at.y, 0, 2, 'RED')
            far.takeDamage = function(attacker) { this.hit = (this.hit ?? 0) + 1; this.hp -= attacker.getDamage() * 5; if (this.hp <= 0) { this.destroy(); return true } return false }
            T.run(15)
            const killed = !far.active
            T.run(8)
            results[type] = { killed, back: Math.round(Math.hypot(guard.x - at.x, guard.y - at.y)), state: T.stateOf(guard) }
            guard.destroy()
        }
        return { ok: Object.values(results).every(({ killed, back, state }) => killed && back < 45 && state === 'IdleState'), ...results }
    },
    'a unit that was sent somewhere goes on when it is hit, then fights': async () => {
        const went = type => {
            T.clear()
            const at = T.open(T.castle(1), 4), unit = T.make(type, at.x - 120, at.y)
            const enemy = new T.classes.WARRIOR(T.scene, at.x, at.y + 60, 0, 2, 'RED')
            unit.orderMove(at.x + 120, at.y)
            T.run(0.3)
            unit.takeDamage(enemy)
            const onTheWay = T.stateOf(unit)
            for (let i = 0; i < 20 && T.stateOf(unit) === 'MoveState'; i++) { enemy.setPosition(at.x, at.y + 60); T.run(0.2) }
            const off = Math.round(Math.hypot(unit.x - at.x - 120, unit.y - at.y))
            unit.changeToIdleState()
            unit.takeDamage(enemy)
            return { onTheWay, off, then: T.stateOf(unit) }
        }
        const archer = went('ARCHER'), shark = went('HARPOON_SHARK'), warrior = went('WARRIOR')
        const ok = one => one.onTheWay === 'MoveState' && one.off <= 10 && /UseAbility|Approaching/.test(one.then)
        return { ok: [archer, shark, warrior].every(ok), archer, shark, warrior }
    },
    'an idle monk heals, and heals on order': async () => {
        const { scene } = T, at = T.open({ x: T.castle(1).x, y: T.castle(1).y + 700 }, 5)
        scene.gamePhysics.getAllUnits().forEach(unit => unit.destroy())
        const monk = T.make('MONK', at.x, at.y), near = new T.classes.WARRIOR(scene, at.x + 100, at.y, 0, 1, 'BLUE')
        near.hp = 500
        T.run(20)
        const healed = near.isFullHp(), stayed = Math.round(Math.hypot(monk.x - at.x, monk.y - at.y))
        const away = new T.classes.WARRIOR(scene, at.x, at.y - 420, 0, 1, 'BLUE')
        away.hp = 500
        scene.gameController.setSelection([monk])
        scene.gameController.clickEntity(away)
        const selected = scene.gameController.activeSelection()[0] === monk
        T.run(25)
        return { ok: healed && stayed < 45 && selected && away.isFullHp(), healed, stayed, selected, away: away.getHp() }
    },
    'soldiers hit a castle from all around': async () => {
        const castle = T.castle(2), { scene } = T, results = {}
        for (const [side, dx, dy] of [['south', 0, 1], ['north', 0, -1], ['west', -1, 0], ['east', 1, 0]]) {
            T.clear()
            castle.hp = 1e9
            const at = T.open({ x: castle.x + dx * 350, y: castle.y + dy * 350 }, 2), hitters = new Set()
            const units = Array.from({ length: 12 }, (_, i) => new T.classes.WARRIOR(scene, at.x - 60 + i % 4 * 40, at.y - 40 + Math.floor(i / 4) * 40, 0, 1, 'BLUE'))
            const takeDamage = castle.takeDamage
            castle.takeDamage = attacker => { hitters.add(attacker); return false }
            units.forEach(unit => unit.orderTarget(castle))
            T.run(20)
            hitters.clear()
            T.run(5)
            castle.takeDamage = takeDamage
            results[side] = hitters.size
        }
        return { ok: Object.values(results).every(count => count >= 10), ...results }
    },
    'a pawn works near by, and runs home when it is hit': async () => {
        const { scene } = T, pawn = T.units(1).find(unit => unit.getUnitType() === 'PAWN'), castle = T.castle(1)
        const resources = scene.gamePhysics.resources.getChildren(), away = resource => Math.hypot(resource.x - pawn.x, resource.y - pawn.y)
        const golds = resources.filter(resource => resource.constructor.name.endsWith('Gold')), Gold = golds[0].constructor
        const near = pawn.findResource(Gold), distance = near && Math.round(away(near))
        for (const gold of golds) if (away(gold) <= 800) gold.destroy()
        const next = pawn.findResource(Gold)
        const tree = resources.filter(resource => resource.active && resource.constructor.name.endsWith('Tree') && pawn.findResource(resource.constructor, 1600))
            .filter(resource => Math.hypot(resource.x - castle.x, resource.y - castle.y) > 600)
            .sort((a, b) => Math.hypot(a.x - castle.x, a.y - castle.y) - Math.hypot(b.x - castle.x, b.y - castle.y))[0]
        pawn.orderTarget(tree)
        T.run(30)
        const working = T.stateOf(pawn), from = Math.hypot(pawn.x - castle.x, pawn.y - castle.y)
        const enemy = new T.classes.WARRIOR(scene, pawn.x + 40, pawn.y, 0, 2, 'RED')
        pawn.takeDamage(enemy); enemy.destroy()
        let closest = Infinity
        T.run(15, () => { closest = Math.min(closest, Math.hypot(pawn.x - castle.x, pawn.y - castle.y)) })
        T.run(15)
        return { ok: !next && /^Pawn/.test(working) && from > 450 && closest < 250 && /^Pawn/.test(T.stateOf(pawn)),
            distance, next: !!next, working, from: Math.round(from), closest: Math.round(closest), after: T.stateOf(pawn) }
    },
    'an order to attack keeps the selection, a click on an own building gives none': async () => {
        const { scene } = T, controller = scene.gameController, units = T.units(1).filter(unit => unit.getUnitType() === 'WARRIOR')
        controller.setSelection(units)
        controller.clickEntity(T.castle(2))
        const kept = controller.activeSelection().length === units.length, states = units.map(T.stateOf)
        controller.clickEntity(T.find(T.buildings(1), 'Barracks'))
        const same = units.map(T.stateOf).join() === states.join()
        return { ok: kept && same && states.every(state => state !== 'IdleState'), kept, same, states }
    },
    'bats, bees and imps are trained in the cave, fly, fight and are hit by ranged units only': async () => {
        const { scene } = T, cave = T.find(T.buildings(1), 'Cave'), results = {}
        T.rich()
        const at = T.open({ x: T.castle(1).x, y: T.castle(1).y + 700 }, 5)
        for (const type of ['BAT', 'BEE', 'IMP']) {
            T.clear()
            const ordered = cave.trainUnit(type)
            T.run(10)
            const unit = T.units(1).find(one => one.getUnitType() === type)
            unit.setPosition(at.x, at.y)
            const enemy = new T.classes.WARRIOR(scene, at.x + 150, at.y, 0, 2, 'RED'), hp = enemy.getHp(), own = unit.getHp()
            T.run(8)
            const hits = enemy.getHp() < hp, isHitByMelee = unit.getHp() < own || !unit.active
            new T.classes.ARCHER(scene, at.x + 250, at.y, 0, 2, 'RED')
            T.run(8)
            results[type] = { ordered, hits, isHitByMelee, isHit: unit.getHp() < own || !unit.active }
        }
        return { ok: Object.values(results).every(({ ordered, hits, isHitByMelee, isHit }) => ordered === 'OK' && hits && !isHitByMelee && isHit), ...results }
    },
    'Show Unit draws units over the buildings': async () => {
        const { scene } = T, castle = T.castle(1), unit = T.units(1)[0], button = document.querySelector('.game-hud-show-unit')
        const under = unit.depth < castle.depth
        button.click(); T.run(0.1)
        const over = unit.depth > castle.depth
        button.click(); T.run(0.1)
        return { ok: under && over && unit.depth < castle.depth, under, over }
    }
}

async function main() {
    const browser = await launch()
    try {
        for (const [name, test] of Object.entries(tests)) {
            if (process.env.ONLY && !name.includes(process.env.ONLY)) continue
            const page = await newPage(browser)
            await page.goto(`${BASE}?map=ngaunhien3&test=1`)
            await page.waitForFunction(() => window.__gameScene?.gameMap && window.__gameScene.gameState?.castle, null, { timeout: 5 * 60_000 })
            await page.evaluate(setUp)
            const result = await page.evaluate(test).catch(error => ({ ok: false, error: error.message.slice(0, 300) }))
            check(name, result.ok, JSON.stringify(result))
            await page.close()
        }
    } finally { await browser.close() }
    done()
}
main().then(() => process.exit()).catch(error => { console.error(error); process.exit(1) })
