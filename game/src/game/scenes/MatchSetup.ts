import { BUILDINGS_SPRITESHEETS } from '../configs/spritesheets/buildings'
import { isHarvestableMapResource } from '../configs/maps'
import { Archery } from '../entities/buildings/Archery'
import { Barracks } from '../entities/buildings/Barracks'
import { BUILDING_FOOTPRINT } from '../entities/buildings/Building'
import { Castle } from '../entities/buildings/Castle'
import { House1 } from '../entities/buildings/House1'
import { Monastery } from '../entities/buildings/Monastery'
import { Tower } from '../entities/buildings/Tower'
import { Gold } from '../entities/resources/Gold'
import { Sheep } from '../entities/resources/Sheep'
import { Tree } from '../entities/resources/Tree'
import { Archer } from '../entities/units/soldiers/Archer'
import { Lancer } from '../entities/units/soldiers/Lancer'
import { Pawn } from '../entities/units/soldiers/Pawn'
import { Warrior } from '../entities/units/soldiers/Warrior'
import { getOpaqueBounds } from '../entities/opaqueBounds'
import type { MapSpawn } from '../types/maps'
import type { GameScene } from './GameScene'

export const MATCH_FACTIONS = [
    { id: 1, color: 'BLUE', name: 'Xanh' },
    { id: 2, color: 'RED', name: 'Đỏ' }
] as const

const BASE_BUILDINGS = [
    { type: 'CASTLE', create: Castle, x: 3, y: -1 },
    { type: 'BARRACKS', create: Barracks, x: 10, y: -7 },
    { type: 'ARCHERY', create: Archery, x: 10, y: 0 },
    { type: 'MONASTERY', create: Monastery, x: 10, y: 7 },
    { type: 'HOUSE1', create: House1, x: 3, y: 7 },
    { type: 'TOWER', create: Tower, x: 16, y: 0 }
] as const

const BASE_UNITS = [
    { create: Pawn, x: 6, y: 3 },
    { create: Pawn, x: 8, y: 3 },
    { create: Pawn, x: 6, y: 5 },
    { create: Warrior, x: 13, y: -3 },
    { create: Lancer, x: 13, y: 3 },
    { create: Archer, x: 13, y: 0 }
] as const

export function createMatch(scene: GameScene): Pawn {
    const { map } = scene
    const taken = new Set(map.resources.map(({ x, y }) => y * map.width + x))
    const startingPawns = MATCH_FACTIONS.map(faction => {
        const spawn = map.getSpawn(faction.id)
        const rival = map.getSpawn(3 - faction.id)
        if (!spawn || !rival) throw new Error('The selected map needs two faction starts.')
        return createBase(scene, faction, spawn, rival, taken)
    })

    for (const resource of map.resources) {
        if (!isHarvestableMapResource(resource.type)) continue
        const { x, y } = map.cellToWorld(resource.x, resource.y)
        if (resource.type === 'sheep') new Sheep(scene, x, y)
        else if (resource.type.startsWith('tree')) new Tree(scene, x, y, Number(resource.type.slice(-1)) - 1, true)
        else new Gold(scene, x, y, Number(resource.type.slice(-1)) - 1, resource)
    }
    return startingPawns[scene.gameState.factionId - 1]
}

function createBase(
    scene: GameScene,
    faction: typeof MATCH_FACTIONS[number],
    spawn: MapSpawn,
    rival: MapSpawn,
    taken: Set<number>
): Pawn {
    const { map } = scene
    const direction = Math.sign(rival.x - spawn.x) || 1
    const inTerritory = (x: number, y: number) =>
        (x - spawn.x) ** 2 + (y - spawn.y) ** 2 < (x - rival.x) ** 2 + (y - rival.y) ** 2
    const at = (x: number, y: number, width = 1, height = 1) => {
        const spot = map.findFreeSpot(
            spawn.worldX + x * direction * map.cellSize,
            spawn.worldY + y * map.cellSize,
            width, height, 'land', taken, 28, inTerritory
        )
        if (!spot) throw new Error(`No free starting position (${x}, ${y}, ${width}×${height}) for faction ${faction.id}.`)
        spot.cells.forEach(cell => taken.add(cell))
        return spot
    }

    for (const { type, create, x, y } of BASE_BUILDINGS) {
        const spritesheet = BUILDINGS_SPRITESHEETS[faction.color][type]
        const art = getOpaqueBounds(scene, spritesheet.key, 0)
        const width = (art.right - art.left) * BUILDING_FOOTPRINT.width
        const height = (art.bottom - art.top) * BUILDING_FOOTPRINT.height
        const spot = at(x, y,
            Math.ceil(width * spritesheet.scale / map.cellSize),
            Math.ceil(height * spritesheet.scale / map.cellSize)
        )
        const offsetX = (art.left + art.right - spritesheet.spriteSize.frameWidth) / 2
        const offsetY = art.bottom - (spritesheet.spriteSize.frameHeight + height) / 2
        new create(scene, spot.x - offsetX * spritesheet.scale, spot.y - offsetY * spritesheet.scale, faction.id, faction.color)
    }

    const workers: Pawn[] = []
    for (const { create, x, y } of BASE_UNITS) {
        const spot = at(x, y, 2, 2)
        const unit = new create(scene, spot.x, spot.y, faction.id, faction.color)
        if (unit instanceof Pawn) workers.push(unit)
    }

    // Give both bases the same initial supply while leaving authored resources available to either side.
    for (let i = 0; i < 4; i++) {
        const spot = at(3 + i, 3, 1, 2)
        new Tree(scene, spot.x, spot.y, i)
    }
    for (let i = 0; i < 3; i++) {
        const spot = at(4 + i, 5)
        new Sheep(scene, spot.x, spot.y)
    }
    for (let i = 0; i < 2; i++) {
        const spot = at(4 + i * 2, -6, 2, 2)
        new Gold(scene, spot.x, spot.y, i)
    }
    return workers[0]
}
