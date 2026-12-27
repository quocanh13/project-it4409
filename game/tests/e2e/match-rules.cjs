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
    'archers get on a tower wherever it stands on the grid, as many as it holds': async () => {
        const { scene, map } = T, castle = T.castle(1), at = T.open(castle, 6), failed = []
        T.rich(); T.clear()
        let tried = 0
        for (const type of ['TOWER', 'PIRATE_TOWER']) {
            const site = T.site(type, castle)
            scene.gameController.placeBuilding(type, site.x, site.y, 1)
            const built = T.buildings(1).at(-1), Tower = built.constructor
            built.destroy()
            for (const [ox, oy] of [[0, 0], [8, 4], [16, 8], [24, 12], [4, 16], [12, 20], [20, 24], [28, 28]]) {
                const tower = new Tower(scene, at.x + ox, at.y + oy, 0, 1, 'BLUE')
                const start = map.nearestStand(tower.x + 40, tower.y + tower.getHeight() / 2 + 60, 'land', 300)
                const archers = Array.from({ length: 5 }, (_, i) => new T.classes.ARCHER(scene, start.x + i * 4, start.y, 0, 1, 'BLUE'))
                T.run(0.05)
                archers.forEach(unit => unit.orderTarget(tower))
                T.run(9)
                const on = archers.filter(unit => unit.isOnRangedBuilding() && unit.onRangedBuildingPostion)
                const rest = archers.filter(unit => !on.includes(unit)).map(T.stateOf)
                // They shoot from up there and stay on it.
                const enemy = new T.classes.WARRIOR(scene, tower.x + 180, tower.y + 60, 0, 2, 'RED'), hp = enemy.getHp()
                enemy.update = () => {}
                T.run(3)
                const isHit = enemy.getHp() < hp && on.every(unit => unit.isOnRangedBuilding())
                if (enemy.active) enemy.destroy()
                T.run(0.1)
                // One of them gets off again, and its place is free.
                on[0]?.orderMove(start.x, start.y)
                T.run(3)
                const isOff = on[0] && !on[0].isOnRangedBuilding() && Math.hypot(on[0].x - start.x, on[0].y - start.y) < 10 && tower.canGetOnTower()
                if (on.length !== 4 || rest[0] !== 'IdleState' || !isHit || !isOff) failed.push([type, ox, oy, on.length, rest, isHit, isOff])
                tried++
                tower.destroy()
                archers.forEach(unit => unit.active && unit.destroy())
                T.run(0.05)
            }
        }
        return { ok: failed.length === 0, tried, failed }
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
    'a felled tree is gone for good, and its place is free': async () => {
        const { scene, map } = T, castle = T.castle(1)
        T.clear()
        const trees = () => scene.gamePhysics.resources.getChildren().filter(resource => resource.constructor.name.endsWith('Tree'))
        const before = trees().length
        const tree = trees().filter(tree => map.canReach(castle.x, castle.y + castle.getHeight() / 2, tree.x, tree.y + tree.getHeight() / 2 - 1, 'land'))
            .sort((a, b) => Math.hypot(a.x - castle.x, a.y - castle.y) - Math.hypot(b.x - castle.x, b.y - castle.y))[0]
        const foot = { x: tree.x, y: tree.y + tree.getHeight() / 2 - 8 }, start = map.nearestStand(foot.x - 60, foot.y + 60, 'land', 300)
        const isOpen = () => map.layers.land.grid.walkable[map.cellAt(foot.x, foot.y)] === 1
        const blocked = !isOpen(), wood = scene.gameState.wood
        const pawn = new T.classes.PAWN(scene, start.x, start.y, 0, 1, 'BLUE')
        tree.hp = 1
        pawn.orderTarget(tree)
        for (let i = 0; i < 60 && tree.active; i++) T.run(0.5)
        T.run(0.5)
        const felled = !tree.active && !tree.scene, free = isOpen()
        T.run(20)
        const paid = scene.gameState.wood > wood
        pawn.destroy()
        // Longer than a tree took to grow back.
        T.run(301)
        return { ok: blocked && felled && free && paid && trees().length === before - 1, blocked, felled, free, paid, before, after: trees().length }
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
    'a building may stand up to BUILD_RANGE from any finished building of its owner': async () => {
        const { BUILD_RANGE } = await import('/src/game/configs/game.ts')
        const { PLACEABLE_BUILDINGS } = await import('/src/game/configs/buildable.ts')
        const { scene } = T, controller = scene.gameController, own = T.castle(1), { size } = PLACEABLE_BUILDINGS.HOUSE1
        T.rich()
        // From the ground of a new house to the picture of a building.
        const room = (x, y, to) => Math.hypot(Math.max(0, Math.abs(x - to.x) - (size.width * 0.9 + to.getWidth()) / 2),
            Math.max(0, Math.abs(y - size.height * 0.225 - to.y) - (size.height * 0.45 + to.getHeight()) / 2))
        const survey = () => {
            const seen = { near: 0, far: 0, wrong: 0, best: undefined, most: 0 }
            const finished = T.buildings(1).filter(one => one.isBuilt())
            for (let dx = -1200; dx <= 1200; dx += 24) for (let dy = -1200; dy <= 1200; dy += 24) {
                const x = own.x + dx, y = own.y + dy, problem = controller.siteProblem('HOUSE1', x, y, 1)
                if (problem && problem !== 'FAR') continue
                const least = Math.min(...finished.map(one => room(x, y, one)))
                if (least <= BUILD_RANGE) seen.near++
                else seen.far++
                if ((least <= BUILD_RANGE) !== !problem) seen.wrong++
                const away = room(x, y, own)
                if (!problem && away > seen.most) { seen.most = Math.round(away); seen.best = { x, y } }
            }
            return seen
        }
        const first = survey(), built = controller.placeBuilding('HOUSE1', first.best.x, first.best.y, 1), during = survey()
        T.run(PLACEABLE_BUILDINGS.HOUSE1.properties.BUILD_TIME + 1)
        const after = survey()
        return { ok: built === 'OK' && [first, during, after].every(one => one.wrong === 0 && one.near > 0 && one.far > 0)
            && during.most <= first.most && after.most > first.most, built, first, during, after }
    },
    'every kind of building has its own limit of units in training': async () => {
        const properties = await import('/src/game/configs/properties/building.ts'), { scene, state } = T
        properties.BARRACKS_PROPERTIES.QUEUE_LIMIT = 2
        properties.ARCHERY_PROPERTIES.QUEUE_LIMIT = 7
        state.wood = state.gold = state.meat = 5000
        const order = (name, type) => {
            const building = T.find(T.buildings(1), name)
            const taken = () => building.getTraining() ? building.getTraining().waiting + 1 : 0
            for (let i = 0; i < 9; i++) if (building.trainUnit(type) !== 'OK') break
            return { taken: taken(), refusal: building.trainUnit(type), panel: scene.gameController.entityInfoPanel.trainingState(building, type, state).blocked }
        }
        const barracks = order('Barracks', 'WARRIOR'), archery = order('Archery', 'ARCHER')
        return { ok: barracks.taken === 2 && archery.taken === 7 && [barracks, archery].every(one => one.refusal === 'QUEUE' && one.panel?.includes('Hàng đợi')), barracks, archery }
    },
    'units are trained one after the other, for their price and time': async () => {
        const { UNIT_PROPERTIES } = await import('/src/game/configs/properties/units.ts')
        ;(await import('/src/game/configs/properties/building.ts')).BARRACKS_PROPERTIES.QUEUE_LIMIT = 5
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
    'an idle unit lets enemies come near, fights back when it is hit, and goes back to its place': async () => {
        const { scene } = T, results = {}
        T.clear()
        const at = T.open({ x: T.castle(1).x, y: T.castle(1).y + 700 }, 5)
        /** An enemy that only stands there. */
        const stand = (x, y) => {
            const one = new T.classes.WARRIOR(scene, x, y, 0, 2, 'RED')
            one.hp = 60; one.update = () => {}; one.canCounter = () => false
            return one
        }
        for (const type of ['WARRIOR', 'ARCHER', 'BAT']) {
            const guard = T.make(type, at.x, at.y), enemy = stand(at.x + 100, at.y)
            guard.hp = 1e6
            const states = new Set()
            for (let i = 0; i < 40; i++) { T.run(0.25); states.add(T.stateOf(guard)) }
            const leftAlone = [...states].join() === 'IdleState' && enemy.hp === 60 && Math.hypot(guard.x - at.x, guard.y - at.y) < 1
            guard.takeDamage(enemy)
            for (let i = 0; i < 80 && enemy.active; i++) T.run(0.25)
            const killed = !enemy.active
            T.run(8)
            const back = Math.round(Math.hypot(guard.x - at.x, guard.y - at.y))
            results[type] = { ok: leftAlone && killed && back < 45 && T.stateOf(guard) === 'IdleState', leftAlone, killed, back, state: T.stateOf(guard) }
            guard.destroy()
            if (enemy.active) enemy.destroy()
        }
        // On a tower or castle it stays there, and shoots at who comes into its range.
        const own = T.castle(1), archer = new T.classes.ARCHER(scene, own.x, own.y, 0, 1, 'BLUE')
        archer.orderTarget(own); T.run(1)
        const enemy = stand(archer.x + 60, own.y + own.getHeight() / 2 + 40)
        for (let i = 0; i < 80 && enemy.active; i++) T.run(0.25)
        results.castle = { ok: !enemy.active && archer.isOnRangedBuilding(), killed: !enemy.active }
        return { ok: Object.values(results).every(({ ok }) => ok), ...results }
    },
    'a unit that helps or fights back goes on to the enemies around, then back to its place': async () => {
        const { scene } = T, results = {}
        const at = T.open({ x: T.castle(1).x, y: T.castle(1).y + 700 }, 6)
        const stand = (x, y, faction, hp) => {
            const one = new T.classes.WARRIOR(scene, x, y, 0, faction, faction === 1 ? 'BLUE' : 'RED')
            one.hp = hp; one.update = () => {}; one.canCounter = one.canHelp = () => false
            return one
        }
        for (const type of ['WARRIOR', 'ARCHER', 'BAT']) for (const how of ['helps', 'fights back']) {
            T.clear()
            const unit = T.make(type, at.x - 80, at.y), post = { x: unit.x, y: unit.y }
            unit.hp = 1e6
            const ally = how === 'helps' ? stand(at.x, at.y - 60, 1, 1e6) : unit
            const first = stand(at.x + 20, at.y, 2, 60), second = stand(at.x + 130, at.y + 80, 2, 60),
                // Not much further than 200 px and its own range from where it ends.
                far = stand(at.x + (type === 'ARCHER' ? 680 : 460), at.y, 2, 60)
            T.run(1)
            const waits = T.stateOf(unit) === 'IdleState'
            ally.takeDamage(first)
            const kills = [], alive = [first, second, far]
            for (let i = 0; i < 160 && kills.length < 2; i++) { T.run(0.25); alive.forEach((one, n) => { if (!one.active && !kills.includes(n)) kills.push(n) }) }
            T.run(10)
            const back = Math.round(Math.hypot(unit.x - post.x, unit.y - post.y))
            results[`${type} ${how}`] = { ok: waits && kills.join() === '0,1' && far.active && back < 45 && T.stateOf(unit) === 'IdleState', waits, kills, far: far.active, back, state: T.stateOf(unit) }
        }
        return { ok: Object.values(results).every(({ ok }) => ok), ...results }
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
    'a melee unit attacks a building from beside it, at random up to 0.2 of its height below its centre': async () => {
        const { scene } = T, results = {}, failed = [], shares = []
        for (const building of [...T.buildings(1)]) {
            const name = building.constructor.name.replace(/^_/, ''), tally = results[name] = { beside: 0, otherwise: 0 }
            building.takeDamage = () => false
            for (const type of ['WARRIOR', 'LANCER']) for (const [dx, dy] of [[-1, 0.3], [1, 0.3], [-0.2, 1], [0.2, -1]]) {
                T.clear()
                const start = scene.gameMap.nearestStand(building.x + dx * (building.getWidth() / 2 + 100), building.y + dy * (building.getHeight() / 2 + 100), 'land', 200)
                if (!start) continue
                const unit = T.make(type, start.x, start.y, 2)
                T.run(0.1)
                if (!scene.gameMap.canReach(unit.x, unit.y, building.x, building.y + building.getHeight() * 0.4, 'land')) continue
                unit.orderTarget(building)
                let hasPlace, found
                T.run(15, () => {
                    if (found) return
                    if (T.stateOf(unit) === 'MeleeApproachingTargetState') hasPlace = unit.unitState.hasPlace
                    else found = { state: T.stateOf(unit), x: Math.round(unit.x - building.x), off: Math.round(unit.y - unit.getPlaceY(building)), share: (unit.getPlaceY(building) - building.y) / building.getHeight() }
                })
                const attacks = found?.state === 'MeleeUseAbilityState' && unit.isTargetInRange(building)
                const beside = attacks && unit.isInAttackPlace(building) && Math.abs(found.off) <= 4 && found.share >= 0 && found.share <= 0.2 && Math.abs(found.x) > building.getWidth() / 2
                if (found) shares.push(found.share)
                if (beside) tally.beside++
                else if (attacks && !hasPlace) tally.otherwise++
                else failed.push([name, type, dx, dy, hasPlace, found ?? T.stateOf(unit)])
            }
        }
        const isSpread = Math.min(...shares) < 0.04 && Math.max(...shares) > 0.16
        return { ok: failed.length === 0 && results.Castle.beside > 0 && isSpread, isSpread, failed, ...results }
    },
    'a pawn finds the nearest resource on the whole map, and works on when it is hit': async () => {
        const { scene } = T, pawn = T.units(1).find(unit => unit.getUnitType() === 'PAWN'), castle = T.castle(1)
        const resources = scene.gamePhysics.resources.getChildren(), away = resource => Math.hypot(resource.x - pawn.x, resource.y - pawn.y)
        const golds = resources.filter(resource => resource.constructor.name.endsWith('Gold')), Gold = golds[0].constructor
        const near = pawn.findResource(Gold), distance = near && Math.round(away(near))
        for (const gold of golds) if (away(gold) <= 800) gold.destroy()
        const next = pawn.findResource(Gold)
        // Once the gold it works on is gone, it goes to the next one, however far that is.
        const last = near && next && (() => { pawn.changeToUseAbilityState(near); return pawn.unitState.getTarget?.() })()
        const isNearest = !!next && golds.every(gold => !gold.active || away(gold) >= away(next) || !scene.gameMap.canReach(pawn.x, pawn.y, gold.x, gold.y + gold.getHeight() / 2 - 1, 'land'))
        const beyond = next && Math.round(away(next))
        const tree = resources.filter(resource => resource.active && resource.constructor.name.endsWith('Tree') && pawn.findResource(resource.constructor, 1600))
            .filter(resource => Math.hypot(resource.x - castle.x, resource.y - castle.y) > 600)
            .sort((a, b) => Math.hypot(a.x - castle.x, a.y - castle.y) - Math.hypot(b.x - castle.x, b.y - castle.y))[0]
        pawn.orderTarget(tree)
        // Sampled at the tree: on its trips to the castle it is somewhere between.
        for (let i = 0; i < 60 && T.stateOf(pawn) !== 'PawnUseAbilityState'; i++) T.run(1)
        const working = T.stateOf(pawn), from = Math.hypot(pawn.x - castle.x, pawn.y - castle.y)
        const enemy = new T.classes.WARRIOR(scene, pawn.x + 40, pawn.y, 0, 2, 'RED')
        const state = pawn.unitState, hp = pawn.getHp()
        pawn.takeDamage(enemy)
        const isWorking = pawn.unitState === state && state.getTarget() === tree
        // Idle, it stays where it is.
        pawn.changeToIdleState()
        const at = { x: pawn.x, y: pawn.y }
        pawn.takeDamage(enemy); enemy.destroy()
        T.run(3)
        const stays = T.stateOf(pawn) === 'IdleState' && Math.hypot(pawn.x - at.x, pawn.y - at.y) < 1 && pawn.getHp() < hp
        return { ok: isNearest && beyond > 800 && last === next && /^Pawn/.test(working) && from > 450 && isWorking && stays,
            distance, beyond, isNearest, goesOn: last === next, working, from: Math.round(from), isWorking, stays }
    },
    'a melee unit attacks another unit from beside it, at random up to 0.2 of its height above or below': async () => {
        const at = T.open({ x: T.castle(1).x, y: T.castle(1).y + 700 }, 5), results = {}
        const place = (unit, target) => {
            const a = unit.body, b = target.body
            return { side: unit.x < target.x ? 'left' : 'right', dy: Math.round(Math.abs(unit.y - target.y) * 10) / 10,
                gap: Math.round((unit.x < target.x ? b.x - (a.x + a.width) : a.x - (b.x + b.width)) * 10) / 10 }
        }
        const shares = []
        const isBeside = (unit, target, { gap, dy }) => gap >= 0 && gap < unit.getUseAbilityRange() && dy <= 0.2 * target.getHeight() + 4
        /** Until the unit attacks: where it stands then. `still`: the target neither moves nor hits back. */
        const attackFrom = (type, dx, dy, still = true) => {
            T.clear()
            const target = new T.classes.WARRIOR(T.scene, at.x, at.y, 0, 2, 'RED'), unit = T.make(type, at.x + dx, at.y + dy)
            target.hp = 1e6
            if (still) target.update = () => {}
            T.run(0.1)
            unit.orderTarget(target)
            let found
            T.run(10, () => { if (!found && T.stateOf(unit) === 'MeleeUseAbilityState') { found = place(unit, target); found.off = Math.abs(unit.y - unit.getPlaceY(target)) } })
            T.run(5)
            return { ...found, ok: !!found && isBeside(unit, target, found) && (!still || found.off <= 4) && target.hp < 1e6, hit: target.hp < 1e6, unit, target }
        }
        const show = ({ ok, side, gap, dy, hit }) => ({ ok, side, gap, dy, hit })
        for (const type of ['WARRIOR', 'LANCER', 'BEAR', 'TROLL', 'THIEF'])
            for (const [name, dx, dy, side] of [['left', -150, 60, 'left'], ['right', 150, -60, 'right'], ['above', -10, -150, 'left'], ['below', 10, 150, 'right'], ['on top', 5, 5, 'right']]) {
                const attack = attackFrom(type, dx, dy), result = show(attack)
                shares.push((attack.unit.getPlaceY(attack.target) - attack.target.y) / attack.target.getHeight())
                results[`${type} ${name}`] = { ...result, ok: result.ok && result.side === side }
            }
        // Both go for each other; from the very same spot they take different sides.
        for (const [name, dx, dy] of [['apart', 120, 100], ['same x', 0, 120], ['same spot', 0, 0]]) results[`duel ${name}`] = show(attackFrom('WARRIOR', dx, dy, false))
        // It keeps up with a slower target that walks by.
        T.clear()
        const walker = new T.classes.WARRIOR(T.scene, at.x - 100, at.y + 60, 0, 2, 'RED'), thief = T.make('THIEF', at.x + 100, at.y - 60)
        walker.hp = 1e6
        walker.changeToMoveSate(at.x + 100, at.y + 60)
        thief.orderTarget(walker)
        T.run(6)
        results.walker = { ok: walker.hp < 1e6, hit: walker.hp < 1e6 }
        const failed = Object.entries(results).filter(([, result]) => !result.ok)
        const isSpread = Math.min(...shares) < -0.1 && Math.max(...shares) > 0.1 && shares.every(share => Math.abs(share) <= 0.2)
        return { ok: failed.length === 0 && isSpread, isSpread, tried: Object.keys(results).length, failed, sample: results['WARRIOR above'], duel: results['duel same x'] }
    },
    'a melee unit takes the other side when something stands on its own': async () => {
        const { scene, map } = T, grid = map.layers.land.grid, size = map.cellSize, results = []
        // Open cells with a closed one on the left and open ground on the right.
        for (let y = 5; y < map.height - 5 && results.length < 5; y += 3) for (let x = 5; x < map.width - 8 && results.length < 5; x++) {
            const open = (dx, dy = 0) => grid.isOpenAt(x + dx, y + dy, 0)
            if (!open(0) || !open(1) || !open(2) || !open(3) || !open(4) || open(-1) || open(-2) || open(-3) || open(-4) || !open(0, 1) || !open(0, 2) || !open(0, 3)) continue
            T.clear()
            const at = map.cellToWorld(x, y), target = new T.classes.WARRIOR(scene, at.x, at.y, 0, 2, 'RED')
            target.hp = 1e6
            target.update = () => {}
            const unit = T.make('WARRIOR', at.x - 5, at.y + 3 * size)
            T.run(0.1)
            unit.orderTarget(target)
            T.run(12)
            results.push({ ok: target.hp < 1e6 && unit.x > target.x && Math.abs(unit.y - unit.getPlaceY(target)) <= 4, x: Math.round(unit.x - target.x), y: Math.round(unit.y - target.y), hit: target.hp < 1e6 })
        }
        return { ok: results.length > 0 && results.every(result => result.ok), results }
    },
    'a pawn works on a resource from beside it, below the centre of trees and gold': async () => {
        const { scene } = T, castle = T.castle(1), kinds = {}, results = {}
        T.clear()
        for (const resource of scene.gamePhysics.resources.getChildren()) {
            const kind = /(Tree|Gold|Sheep|Pig)$/.exec(resource.constructor.name)?.[1]
            if (kind && resource.active) (kinds[kind] ??= []).push(resource)
        }
        for (const [kind, list] of Object.entries(kinds)) {
            list.sort((a, b) => Math.hypot(a.x - castle.x, a.y - castle.y) - Math.hypot(b.x - castle.x, b.y - castle.y))
            const tally = results[kind] = { tried: 0, beside: 0, otherwise: 0, idle: [], far: [] }
            for (const resource of list.slice(0, 12)) for (const [dx, dy] of [[-120, 90], [120, 90]]) {
                const start = scene.gameMap.nearestStand(resource.x + dx, resource.y + dy, 'land', 200)
                if (!start || !resource.active) continue
                const pawn = new T.classes.PAWN(scene, start.x, start.y, 0, 1, 'BLUE')
                T.run(0.1)
                if (!scene.gameMap.canReach(pawn.x, pawn.y, resource.x, resource.y + resource.getHeight() / 2 - 1, 'land')) { pawn.destroy(); continue }
                pawn.orderTarget(resource)
                let hasPlace, found
                T.run(12, () => {
                    if (found || !pawn.active) return
                    if (T.stateOf(pawn) === 'PawnApproachingTargetState') hasPlace = pawn.unitState.hasPlace
                    else found = { state: T.stateOf(pawn), beside: pawn.isInAttackPlace(resource)
                        && Math.abs(pawn.y - resource.y - (['Tree', 'Gold'].includes(kind) ? 0.2 * resource.getHeight() : 0)) <= 4, inRange: pawn.isTargetInRange(resource) }
                })
                tally.tried++
                if (found?.state !== 'PawnUseAbilityState' || !found.inRange) tally.idle.push([found?.state ?? T.stateOf(pawn), hasPlace, Math.round(start.x - resource.x), Math.round(start.y - resource.y), Math.round(pawn.x - resource.x), Math.round(pawn.y - resource.y), resource.active])
                else if (found.beside) tally.beside++
                else if (hasPlace) tally.far.push([Math.round(pawn.x - resource.x), Math.round(pawn.y - resource.y)])
                else tally.otherwise++
                pawn.destroy()
            }
        }
        return { ok: ['Tree', 'Gold', 'Sheep'].every(kind => results[kind]?.beside > 0)
            && Object.values(results).every(({ far, idle }) => far.length === 0 && idle.length === 0), ...results }
    },
    'a unit ordered to attack turns to a more important attacker only, on its way as well as in the fight': async () => {
        const { scene } = T, at = T.open({ x: T.castle(1).x, y: T.castle(1).y + 700 }, 5), results = {}
        // Warriors are tier 1, archers tier 3: [the unit, its target, who hits it, whether it turns to them].
        for (const isOnWay of [false, true]) for (const [type, first, second, turns] of [['WARRIOR', 'ARCHER', 'WARRIOR', true], ['ARCHER', 'ARCHER', 'WARRIOR', true],
            ['WARRIOR', 'WARRIOR', 'ARCHER', false], ['ARCHER', 'WARRIOR', 'ARCHER', false],
            ['WARRIOR', 'WARRIOR', 'WARRIOR', false], ['ARCHER', 'ARCHER', 'ARCHER', false]]) {
            T.clear()
            const unit = new T.classes[type](scene, at.x, at.y, 0, 1, 'BLUE')
            const target = new T.classes[first](scene, at.x + (isOnWay ? 600 : 90), at.y, 0, 2, 'RED'), attacker = new T.classes[second](scene, at.x - 90, at.y, 0, 2, 'RED')
            for (const one of [unit, target, attacker]) one.hp = 1e6
            for (const one of [target, attacker]) { one.update = () => {}; one.canHelp = () => false }
            T.run(0.1)
            unit.orderTarget(target)
            if (isOnWay) T.run(0.3)
            else for (let i = 0; i < 20 && !T.stateOf(unit).endsWith('UseAbilityState'); i++) T.run(0.5)
            const attacked = (isOnWay ? /Approach/ : /UseAbilityState$/).test(T.stateOf(unit)) && unit.unitState.getTarget() === target
            unit.takeDamage(attacker)
            results[`${type}${isOnWay ? ' on its way' : ''}: ${first}, then ${second}`] = { ok: attacked && unit.unitState.getTarget() === (turns ? attacker : target), attacked, turns }
        }
        return { ok: Object.values(results).every(({ ok }) => ok), ...results }
    },
    'a unit drawn off by another enemy goes back to the one it was sent at, or finds another when that is gone': async () => {
        const { scene } = T, castle = T.castle(2), results = {}
        const at = T.open({ x: T.castle(1).x, y: T.castle(1).y + 700 }, 6), byCastle = T.open({ x: castle.x, y: castle.y + castle.getHeight() / 2 + 150 }, 3)
        castle.takeDamage = () => false
        const enemy = (type, x, y, hp = 1e6) => {
            const one = new T.classes[type](scene, x, y, 0, 2, 'RED')
            one.hp = hp; one.update = () => {}; one.canHelp = () => false
            return one
        }
        const targetOf = unit => unit.unitState.getTarget?.()
        const until = (seconds, done) => { for (let i = 0; i < seconds * 4 && !done(); i++) T.run(0.25); return !!done() }
        for (const type of ['WARRIOR', 'ARCHER', 'BAT']) for (const what of ['unit', 'castle']) {
            T.clear()
            const place = what === 'castle' ? byCastle : at
            const unit = T.make(type, place.x, place.y)
            unit.hp = 1e6
            const ordered = what === 'castle' ? castle : enemy('ARCHER', at.x + 130, at.y)
            T.run(0.1)
            unit.orderTarget(ordered)
            const began = until(10, () => T.stateOf(unit).endsWith('UseAbilityState') && targetOf(unit) === ordered)
            const other = enemy('WARRIOR', unit.x - 80, unit.y + 10, 20)
            // Nearer to the unit than the one it was sent at: it must not stay for this one.
            const near = enemy('ARCHER', unit.x - 90, unit.y + 30)
            T.run(0.05)
            unit.takeDamage(other)
            const isDrawnOff = targetOf(unit) === other
            const isKilled = until(20, () => !other.active)
            // An arrow kills while the archer waits for its next shot: it turns then.
            const isBack = until(4, () => targetOf(unit) === ordered)
            // Drawn off again, and the one it was sent at falls meanwhile.
            const second = enemy('WARRIOR', unit.x - 60, unit.y + 10, 20)
            T.run(0.05)
            unit.takeDamage(second)
            let finds = true
            if (what === 'unit') {
                ordered.destroy()
                finds = until(20, () => !second.active)
                finds &&= until(4, () => targetOf(unit) === near)
            }
            // A new order to walk: the old one is forgotten.
            near.destroy()
            if (second.active) second.destroy()
            unit.orderMove(unit.x + 30, unit.y + 40)
            T.run(4)
            const isForgotten = T.stateOf(unit) === 'IdleState' && !unit.hasOrderedTarget()
            results[`${type} ${what}`] = { ok: began && isDrawnOff && isKilled && isBack && finds && isForgotten, began, isDrawnOff, isKilled, isBack, finds, isForgotten }
        }
        delete castle.takeDamage
        // On a tower: back to it while it is in range, never down to go after it.
        T.clear()
        const own = T.castle(1), archer = new T.classes.ARCHER(scene, own.x, own.y, 0, 1, 'BLUE')
        archer.hp = 1e6
        archer.orderTarget(own); T.run(1)
        const below = enemy('ARCHER', archer.x + 60, own.y + own.getHeight() / 2 + 40)
        archer.orderTarget(below); T.run(1)
        const began = targetOf(archer) === below, other = enemy('WARRIOR', archer.x - 40, own.y + own.getHeight() / 2 + 40, 20)
        archer.takeDamage(other)
        const isDrawnOff = targetOf(archer) === other, isKilled = until(20, () => !other.active)
        T.run(0.3)
        const isBack = targetOf(archer) === below
        below.setPosition(own.x + 1500, own.y)
        T.run(4)
        const stays = archer.isOnRangedBuilding()
        results.tower = { ok: began && isDrawnOff && isKilled && isBack && stays, began, isDrawnOff, isKilled, isBack, stays }
        return { ok: Object.values(results).every(({ ok }) => ok), ...results }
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
            // Their bodies are in place from the next step on.
            T.run(0.05)
            unit.orderTarget(enemy)
            T.run(8)
            const hits = enemy.getHp() < hp, isHitByMelee = unit.getHp() < own || !unit.active
            new T.classes.ARCHER(scene, at.x + 250, at.y, 0, 2, 'RED').orderTarget(unit)
            T.run(8)
            results[type] = { ordered, hits, isHitByMelee, isHit: unit.getHp() < own || !unit.active }
        }
        return { ok: Object.values(results).every(({ ordered, hits, isHitByMelee, isHit }) => ordered === 'OK' && hits && !isHitByMelee && isHit), ...results }
    },
    'the build menu lies right below the menu in the corner, folded or not, and follows it; the menu and the resources fold': async () => {
        const menu = [...document.querySelectorAll('.game-panel')].find(panel => panel.textContent.includes('Menu chính')), help = menu.querySelector('details')
        const panel = document.querySelector('.game-hud-buildings'), toggle = panel.querySelector('.game-hud-panel-toggle')
        const drawn = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
        const gap = async () => { await drawn(); return Math.round(panel.getBoundingClientRect().top - menu.getBoundingClientRect().bottom) }
        const gaps = [await gap()]
        toggle.click(); gaps.push(await gap())
        help.open = true; gaps.push(await gap())
        toggle.click(); gaps.push(await gap())
        help.open = false; gaps.push(await gap())
        // The menu and the resources fold too: what is on their first line stays.
        const state = document.querySelector('.game-hud-state'), shows = (panel, what) => panel.querySelector(what).offsetParent !== null
        const folds = async (panel, stays, goes) => {
            const button = panel.querySelector('.game-hud-panel-toggle'), tall = panel.offsetHeight
            button.click(); gaps.push(await gap())
            const folded = shows(panel, stays) && !shows(panel, goes) && button.offsetParent !== null && panel.offsetHeight < tall
            button.click(); gaps.push(await gap())
            return folded && shows(panel, goes) && panel.offsetHeight === tall
        }
        const menuFolds = await folds(menu, 'button', 'details') && await folds(menu, 'button', '[title^="Làm mờ"]'), stateFolds = await folds(state, '.game-hud-resources', '.game-hud-capacities')
        return { ok: gaps.every(one => one === 10) && menuFolds && stateFolds, gaps, menuFolds, stateFolds }
    },
    'trees and buildings fade over a unit only while Show unit is on': async () => {
        const { scene } = T, castle = T.castle(1), at = { x: castle.x, y: castle.y - castle.getHeight() * 0.3 }
        T.clear()
        const button = [...document.querySelectorAll('.game-panel button')].find(one => one.textContent.startsWith('Show unit'))
        const tree = scene.gamePhysics.resources.getChildren().find(one => one.constructor.name.endsWith('Tree'))
        const units = [at, { x: tree.x, y: tree.y - tree.getHeight() * 0.2 }].map(({ x, y }) => new T.classes.WARRIOR(scene, x, y, 0, 1, 'BLUE'))
        const places = units.map(({ x, y }) => ({ x, y }))
        // They would be pushed out of there.
        const look = () => { for (let i = 0; i < 30; i++) { units.forEach((unit, n) => unit.setPosition(places[n].x, places[n].y)); T.run(1 / 60) } return [castle.alpha, tree.alpha] }
        const before = look()
        button.click(); const on = look(), label = button.textContent
        button.click(); const after = look()
        return { ok: [...before, ...after].every(alpha => alpha === 1) && on.every(alpha => alpha < 0.5) && label.endsWith('BẬT') && button.textContent.endsWith('tắt'), before, on, after }
    },
    'a unit type button adds all units of its type, and takes them all out when some are selected': async () => {
        const { scene, classes } = T, controller = scene.gameController, at = T.open(T.castle(1))
        T.clear()
        const make = (type, faction = 1) => new classes[type](scene, at.x, at.y, 0, faction, faction === 1 ? 'BLUE' : 'RED')
        const warriors = [make('WARRIOR'), make('WARRIOR'), make('WARRIOR')], archers = [make('ARCHER'), make('ARCHER')]
        make('WARRIOR', 2); make('PAWN', 2)
        const button = type => document.querySelector(`.game-hud-unit-types [data-unit-type="${type}"]`)
        const state = type => `${button(type).getAttribute('aria-pressed')} ${button(type).querySelector('strong').textContent}`
        const is = (...units) => controller.selectedUnits.length === units.length && units.every(unit => controller.selectedUnits.includes(unit))
        const click = type => { button(type).click(); controller.update() }
        const steps = {}
        controller.setSelection([archers[0]]); controller.update()
        steps.off = state('WARRIOR') === 'false 0/3' && state('ARCHER') === 'true 1/2'
        steps.enemyTypeHidden = button('PAWN').hidden && !button('WARRIOR').hidden
        click('WARRIOR'); steps.added = is(archers[0], ...warriors) && state('WARRIOR') === 'true 3/3' && state('ARCHER') === 'true 1/2'
        click('WARRIOR'); steps.removed = is(archers[0]) && state('WARRIOR') === 'false 0/3'
        controller.setSelection([warriors[1], ...archers]); controller.update()
        steps.onWithOne = state('WARRIOR') === 'true 1/3'
        click('WARRIOR'); steps.oneRemoved = is(...archers)
        controller.toggleBuildingSelection('TOWER'); click('ARCHER')
        steps.buildingCancelled = controller.selectedBuilding === undefined && is(...archers)
        archers.forEach(unit => unit.destroy()); controller.update()
        steps.goneTypeHidden = button('ARCHER').hidden && is()
        const toggle = document.querySelector('.game-hud-unit-types .game-hud-panel-toggle'), shown = () => button('WARRIOR').offsetParent !== null
        click('WARRIOR'); toggle.click(); controller.update()
        steps.folded = !shown() && toggle.offsetParent !== null && is(...warriors)
        toggle.click(); steps.opened = shown() && is(...warriors)
        return { ok: Object.values(steps).every(Boolean), ...steps }
    }
}

async function main() {
    const browser = await launch()
    try {
        // PART=1/3 runs every third test, from the first one, so that the parts can run side by side.
        const [part, parts] = (process.env.PART || '1/1').split('/').map(Number)
        for (const [index, [name, test]] of Object.entries(tests).entries()) {
            if (index % parts !== part - 1) continue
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
