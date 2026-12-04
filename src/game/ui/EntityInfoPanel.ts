import { Building } from "../entities/buildings/Building"
import { Archery } from "../entities/buildings/Archery"
import { Barracks } from "../entities/buildings/Barracks"
import { Castle } from "../entities/buildings/Castle"
import { Cave } from "../entities/buildings/Cave"
import { FishHut } from "../entities/buildings/FishHut"
import { GoblinHut } from "../entities/buildings/GoblinHut"
import { GroundPirateTower } from "../entities/buildings/GroundPirateTower"
import { House1 } from "../entities/buildings/House1"
import { House2 } from "../entities/buildings/House2"
import { House3 } from "../entities/buildings/House3"
import { Monastery } from "../entities/buildings/Monastery"
import { Tower } from "../entities/buildings/Tower"
import { WaterPirateTower } from "../entities/buildings/WaterPirateTower"
import { WoodenFence } from "../entities/buildings/WoodenFence"
import { Entity } from "../entities/Entity"
import { Gold } from "../entities/resources/Gold"
import { Pig } from "../entities/resources/Pig"
import { Resource } from "../entities/resources/Resource"
import { Sheep } from "../entities/resources/Sheep"
import { Tree } from "../entities/resources/Tree"
import { Unit } from "../entities/units/Unit"
import { UNIT_PROPERTIES } from "../configs/properties/units"
import type { GameState } from "../scenes/GameState"
import type { UnitType } from "../types/units"
import {
    createBuildingInfo,
    createResourceInfo,
    createUnitInfo,
    type BuildingTrainingData,
    type SpawnUnitData
} from "./EntityInfo"

const AVATAR_BASE = import.meta.env.BASE_URL + "assets/ui elements/ui elements/human avatars/"

const UNIT_META: Record<UnitType, { name: string, icon?: string }> = {
    WARRIOR: { name: "Bộ binh", icon: AVATAR_BASE + "avatars_01.png" },
    LANCER: { name: "Lính giáo", icon: AVATAR_BASE + "avatars_02.png" },
    ARCHER: { name: "Cung thủ", icon: AVATAR_BASE + "avatars_03.png" },
    MONK: { name: "Tu sĩ", icon: AVATAR_BASE + "avatars_04.png" },
    PAWN: { name: "Nông dân", icon: AVATAR_BASE + "avatars_05.png" },
    BEAR: { name: "Gấu" },
    LIZARD: { name: "Thằn lằn" },
    SPIDER: { name: "Nhện" },
    SNAKE: { name: "Rắn" },
    TURTLE: { name: "Rùa" },
    GNOLL: { name: "Gnoll" },
    GNOME: { name: "Gnome" },
    MINOTAUR: { name: "Minotaur" },
    PANDA: { name: "Gấu trúc" },
    SKULL: { name: "Đầu lâu" },
    THIEF: { name: "Đạo tặc" },
    HARPOON_SHARK: { name: "Cá mập lao" },
    BOMB_FISH: { name: "Cá bom" },
    PADDLE_SHARK: { name: "Cá mập chèo" },
    SPEAR_GOBLIN: { name: "Goblin giáo" },
    PIG_SPEAR_GOBLIN: { name: "Goblin cưỡi heo" },
    TORCH_GOBLIN: { name: "Goblin đuốc" },
    PROJECTILE_HEX_SHAMAN: { name: "Pháp sư Hex" },
    SPELL_HEX_SHAMAN: { name: "Phù thủy Hex" },
    TROLL: { name: "Troll" },
    BAT: { name: "Dơi" },
    BEE: { name: "Ong" },
    IMP: { name: "Tiểu quỷ" }
}

const BUILDING_META: Array<[new (...args: never[]) => Building, { name: string, description: string }]> = [
    [Castle, { name: "Lâu đài", description: "Công trình trung tâm phòng thủ bằng cung thủ." }],
    [Barracks, { name: "Doanh trại", description: "Huấn luyện bộ binh và lính giáo." }],
    [Archery, { name: "Trại cung", description: "Huấn luyện cung thủ tầm xa." }],
    [Monastery, { name: "Tu viện", description: "Huấn luyện tu sĩ hồi máu cho đồng minh." }],
    [House1, { name: "Nhà dân", description: "Tăng sức chứa và huấn luyện nông dân." }],
    [House2, { name: "Nhà dân", description: "Tăng sức chứa và huấn luyện nông dân." }],
    [House3, { name: "Nhà dân", description: "Tăng sức chứa và huấn luyện nông dân." }],
    [Tower, { name: "Tháp canh", description: "Tháp phòng thủ cho phép cung thủ đứng bắn." }],
    [Cave, { name: "Hang quái", description: "Sinh ra các quái thú hoang dã." }],
    [GoblinHut, { name: "Lều Goblin", description: "Huấn luyện các chiến binh Goblin." }],
    [FishHut, { name: "Lều cá", description: "Huấn luyện thủy quái chiến đấu." }],
    [WoodenFence, { name: "Hàng rào gỗ", description: "Chướng ngại vật phòng thủ." }],
    [GroundPirateTower, { name: "Tháp hải tặc", description: "Tháp phòng thủ của hải tặc." }],
    [WaterPirateTower, { name: "Tháp hải tặc", description: "Tháp phòng thủ trên mặt nước." }]
]

function getBuildingMeta(building: Building): { name: string, description?: string } {
    for (const [BuildingClass, meta] of BUILDING_META) {
        if (building instanceof BuildingClass) return meta
    }
    return { name: "Công trình" }
}

function getResourceMeta(resource: Resource): { name: string, resourceName: string } {
    if (resource instanceof Gold) return { name: "Mỏ vàng", resourceName: "Vàng" }
    if (resource instanceof Tree) return { name: "Cây gỗ", resourceName: "Gỗ" }
    if (resource instanceof Sheep) return { name: "Cừu", resourceName: "Thịt" }
    if (resource instanceof Pig) return { name: "Heo", resourceName: "Thịt" }
    return { name: "Tài nguyên", resourceName: "Tài nguyên" }
}

function toAssetUrl(path: string): string {
    const clean = path.startsWith("/") ? path.slice(1) : path
    return import.meta.env.BASE_URL + clean
}

function toSpawnUnitData(unitType: UnitType): SpawnUnitData {
    const props = UNIT_PROPERTIES[unitType]
    const meta = UNIT_META[unitType]
    return {
        id: unitType,
        name: meta.name,
        icon: meta.icon,
        health: { current: props.MAX_HP, max: props.MAX_HP },
        damage: props.DAMAGE,
        speed: props.SPEED,
        attackRange: props.ATTACK_RANGE,
        attackDelayMs: props.ATTACK_DELAY,
        capacity: props.CAPACITY,
        cost: { wood: props.WOOD, gold: props.GOLD, meat: props.MEAT }
    }
}

export class EntityInfoPanel {
    private container: HTMLElement
    private currentEntity?: Entity
    private onEntityDestroy = () => this.hide()

    constructor() {
        this.container = document.createElement("aside")
        this.container.className = "entity-info-overlay"
        this.container.setAttribute("aria-label", "Thông tin thực thể")
        this.container.hidden = true

        const stopEvent = (event: Event) => event.stopPropagation()
        this.container.addEventListener("pointerdown", stopEvent)
        this.container.addEventListener("wheel", stopEvent)

        const host = document.getElementById("app") ?? document.body
        host.append(this.container)
    }

    show(entity: Entity, gameState: GameState): void {
        if (!entity.active) {
            this.hide()
            return
        }

        this.detachCurrentEntity()
        this.currentEntity = entity
        entity.once("destroy", this.onEntityDestroy)

        const content = this.renderEntity(entity, gameState)
        if (!content) {
            this.hide()
            return
        }

        this.container.replaceChildren(content)
        this.container.hidden = false
    }

    hide(): void {
        this.detachCurrentEntity()
        this.container.replaceChildren()
        this.container.hidden = true
    }

    destroy(): void {
        this.hide()
        this.container.remove()
    }

    private detachCurrentEntity(): void {
        if (!this.currentEntity) return
        this.currentEntity.off("destroy", this.onEntityDestroy)
        this.currentEntity = undefined
    }

    private renderEntity(entity: Entity, gameState: GameState): HTMLElement | undefined {
        const health = {
            current: Math.max(0, entity.getHp()),
            max: entity.getMaxHp()
        }

        if (entity instanceof Unit) {
            const meta = UNIT_META[entity.getUnitType()]
            return createUnitInfo({
                name: meta.name,
                icon: meta.icon,
                health,
                damage: entity.getDamage(),
                speed: entity.getSpeed(),
                attackRange: entity.getUseAbilityRange(),
                attackDelayMs: entity.getUseAbilityDelay()
            })
        }

        if (entity instanceof Resource) {
            const meta = getResourceMeta(entity)
            return createResourceInfo({
                name: meta.name,
                health,
                resourceName: meta.resourceName,
                remaining: Math.max(0, entity.getRemainResourceQuantity()),
                maximum: entity.getMaxResourceQuantity()
            })
        }

        if (entity instanceof Building) {
            const meta = getBuildingMeta(entity)
            const training = this.buildTrainingData(entity, gameState)
            return createBuildingInfo({
                name: meta.name,
                icon: toAssetUrl(entity.getDefaultSpritesheet().path),
                health,
                description: meta.description,
                training
            }).element
        }

        return undefined
    }

    private buildTrainingData(building: Building, gameState: GameState): BuildingTrainingData | undefined {
        if (building.factionId !== gameState.factionId) return undefined
        const spawnable = building.getSpawnableUnitTypes()
        if (spawnable.length === 0) return undefined

        const units = spawnable.map(toSpawnUnitData)
        return {
            units,
            availability: gameState.getTrainingAvailability(spawnable[0]),
            onSpawn: (unitId) => {
                const unitType = unitId as UnitType
                const result = building.spawnUnit(unitType)
                return {
                    success: result instanceof Unit,
                    availability: gameState.getTrainingAvailability(unitType)
                }
            }
        }
    }
}
