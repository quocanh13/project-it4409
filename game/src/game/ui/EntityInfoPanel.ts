import type { GameScene } from "../scenes/GameScene"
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
import { TRAINING_QUEUE_LIMIT } from "../configs/game"
import { REFUSALS } from "../configs/refusals"
import { BOAT_IDLE_SPRITESHEET } from "../configs/spritesheets/boat"
import type { GameState } from "../scenes/GameState"
import type { UnitType } from "../types/units"
import {
    createBuildingInfo,
    createResourceInfo,
    createUnitInfo,
    setLiveMeter,
    type BuildingTrainingData,
    type SpawnUnitData,
    type TrainingProgress,
    type TrainingAvailability
} from "./EntityInfo"

const AVATAR_BASE = import.meta.env.BASE_URL + "assets/ui elements/ui elements/human avatars/"
const ENEMY_AVATAR_BASE = import.meta.env.BASE_URL + "assets/enemy/enemy avatars/"
const ENEMY_SPRITE_BASE = import.meta.env.BASE_URL + "assets/enemy/enemies/"

const UNIT_META: Record<UnitType, { name: string, icon?: string, iconFrameSize?: number }> = {
    WARRIOR: { name: "Bộ binh", icon: AVATAR_BASE + "avatars_01.png" },
    LANCER: { name: "Lính giáo", icon: AVATAR_BASE + "avatars_02.png" },
    ARCHER: { name: "Cung thủ", icon: AVATAR_BASE + "avatars_03.png" },
    MONK: { name: "Tu sĩ", icon: AVATAR_BASE + "avatars_04.png" },
    PAWN: { name: "Nông dân", icon: AVATAR_BASE + "avatars_05.png" },
    BEAR: { name: "Gấu", icon: ENEMY_AVATAR_BASE + "enemy_avatars_14.png" },
    LIZARD: { name: "Thằn lằn", icon: ENEMY_AVATAR_BASE + "enemy_avatars_07.png" },
    SPIDER: { name: "Nhện", icon: ENEMY_AVATAR_BASE + "enemy_avatars_11.png" },
    SNAKE: { name: "Rắn", icon: ENEMY_AVATAR_BASE + "enemy_avatars_13.png" },
    TURTLE: { name: "Rùa", icon: ENEMY_AVATAR_BASE + "enemy_avatars_08.png" },
    GNOLL: { name: "Gnoll", icon: ENEMY_AVATAR_BASE + "enemy_avatars_10.png" },
    GNOME: { name: "Gnome", icon: ENEMY_AVATAR_BASE + "enemy_avatars_15.png" },
    MINOTAUR: { name: "Minotaur", icon: ENEMY_AVATAR_BASE + "enemy_avatars_09.png" },
    PANDA: { name: "Gấu trúc", icon: ENEMY_AVATAR_BASE + "enemy_avatars_12.png" },
    SKULL: { name: "Đầu lâu", icon: ENEMY_AVATAR_BASE + "enemy_avatars_01.png" },
    THIEF: { name: "Đạo tặc", icon: ENEMY_AVATAR_BASE + "enemy_avatars_06.png" },
    HARPOON_SHARK: { name: "Cá mập lao", icon: ENEMY_AVATAR_BASE + "harpoon_shark.png" },
    BOMB_FISH: { name: "Cá bom", icon: ENEMY_AVATAR_BASE + "bomb_fish.png" },
    PADDLE_SHARK: { name: "Cá mập chèo", icon: ENEMY_AVATAR_BASE + "paddle_shark.png" },
    SPEAR_GOBLIN: { name: "Goblin giáo", icon: ENEMY_AVATAR_BASE + "spear_goblin.png" },
    PIG_SPEAR_GOBLIN: { name: "Goblin cưỡi heo", icon: ENEMY_SPRITE_BASE + "goblin raiders/pig rider spear goblin/pig_rider_idle.png", iconFrameSize: 256 },
    TORCH_GOBLIN: { name: "Goblin đuốc", icon: ENEMY_AVATAR_BASE + "torch_goblin.png" },
    PROJECTILE_HEX_SHAMAN: { name: "Pháp sư Hex", icon: ENEMY_AVATAR_BASE + "hex_shaman.png" },
    SPELL_HEX_SHAMAN: { name: "Phù thủy Hex", icon: ENEMY_AVATAR_BASE + "hex_shaman.png" },
    TROLL: { name: "Troll", icon: ENEMY_AVATAR_BASE + "enemy_avatars_16.png" },
    BAT: { name: "Dơi", icon: ENEMY_SPRITE_BASE + "bat/bat_idle.png", iconFrameSize: 160 },
    BEE: { name: "Ong", icon: ENEMY_SPRITE_BASE + "bee/bee_idle.png", iconFrameSize: 160 },
    IMP: { name: "Tiểu quỷ", icon: ENEMY_SPRITE_BASE + "imp/imp_idle.png", iconFrameSize: 128 },
    BOAT: { name: "Thuyền", icon: toAssetUrl(BOAT_IDLE_SPRITESHEET.path), iconFrameSize: 256 }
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
        iconFrameSize: meta.iconFrameSize,
        health: { current: props.MAX_HP, max: props.MAX_HP },
        damage: props.DAMAGE,
        speed: props.SPEED,
        attackRange: props.ATTACK_RANGE,
        attackDelayMs: props.ATTACK_DELAY,
        capacity: props.CAPACITY,
        cost: { wood: props.WOOD, gold: props.GOLD, meat: props.MEAT },
        trainSeconds: props.TRAIN_TIME
    }
}

export class EntityInfoPanel {
    private container: HTMLElement
    private currentEntity?: Entity
    private gameState?: GameState
    /** What the panel shows now, so refresh() touches the DOM only when a value changed. */
    private shown = { hp: NaN, maxHp: NaN, remaining: NaN, maximum: NaN, availability: "", progress: "" }
    private refreshTraining?: (state: TrainingAvailability) => void
    private showProgress?: (progress?: TrainingProgress) => void
    private onEntityDestroy = () => this.hide()

    constructor() {
        this.container = document.createElement("aside")
        this.container.className = "entity-info-overlay"
        this.container.setAttribute("aria-label", "Thông tin thực thể")
        this.container.hidden = true

        const stopEvent = (event: Event) => event.stopPropagation()
        for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "wheel", "contextmenu"])
            this.container.addEventListener(type, stopEvent)
        this.container.addEventListener("contextmenu", event => event.preventDefault())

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
        this.gameState = gameState
        entity.once("destroy", this.onEntityDestroy)

        const content = this.renderEntity(entity, gameState)
        if (!content) {
            this.hide()
            return
        }

        this.container.replaceChildren(content)
        this.container.hidden = false
        this.refresh()
    }

    /** Called every frame: follows HP, the resource left and, for buildings, what can be trained. */
    refresh(): void {
        const entity = this.currentEntity
        if (!entity || this.container.hidden) return
        if (!entity.active) {
            this.hide()
            return
        }
        const hp = Math.max(0, entity.getHp())
        const maxHp = entity.getMaxHp()
        if (hp !== this.shown.hp || maxHp !== this.shown.maxHp) {
            this.shown.hp = hp
            this.shown.maxHp = maxHp
            setLiveMeter(this.container, "hp", hp, maxHp)
        }
        if (entity instanceof Resource) {
            const remaining = Math.max(0, entity.getRemainResourceQuantity())
            const maximum = entity.getMaxResourceQuantity()
            if (remaining !== this.shown.remaining || maximum !== this.shown.maximum) {
                this.shown.remaining = remaining
                this.shown.maximum = maximum
                setLiveMeter(this.container, "resource", remaining, maximum)
            }
        }
        if (entity instanceof Building && this.refreshTraining && this.gameState) {
            const spawnable = entity.getSpawnableUnitTypes()
            const state = this.trainingState(entity, spawnable[0], this.gameState)
            const key = JSON.stringify(state)
            if (key !== this.shown.availability) {
                this.shown.availability = key
                this.refreshTraining(state)
            }
            const training = entity.getTraining()
            const progress = training && {
                name: UNIT_META[training.unitType].name, percent: Math.floor(training.progress * 100), waiting: training.waiting
            }
            const shown = JSON.stringify(progress ?? "")
            if (shown !== this.shown.progress) {
                this.shown.progress = shown
                this.showProgress?.(progress)
            }
        }
    }

    /** What the faction can train with now, and whether the building takes orders. */
    private trainingState(building: Building, unitType: UnitType, gameState: GameState): TrainingAvailability {
        const training = building.getTraining()
        const isFull = training !== undefined && training.waiting + 1 >= TRAINING_QUEUE_LIMIT
        return {
            ...gameState.getTrainingAvailability(unitType),
            blocked: !building.isBuilt() ? REFUSALS.UNBUILT : isFull ? REFUSALS.QUEUE : undefined
        }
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
        this.shown = { hp: NaN, maxHp: NaN, remaining: NaN, maximum: NaN, availability: "", progress: "" }
        this.refreshTraining = undefined
        this.showProgress = undefined
        this.gameState = undefined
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
                iconFrameSize: meta.iconFrameSize,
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
            const { path, spriteSize } = entity.getDefaultSpritesheet()
            const info = createBuildingInfo({
                name: meta.name,
                icon: toAssetUrl(path),
                iconFrameSize: { width: spriteSize.frameWidth, height: spriteSize.frameHeight },
                health,
                description: meta.description,
                training
            })
            this.refreshTraining = info.refreshTrainingAvailability
            this.showProgress = info.showTrainingProgress
            return info.element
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
            availability: this.trainingState(building, spawnable[0], gameState),
            onSpawn: (unitId) => {
                const unitType = unitId as UnitType
                // Online the order is played by every page at the same step (see OnlineGame).
                const online = (building.scene as GameScene | undefined)?.online
                if (online) {
                    online.train(building, unitType)
                    return { success: true, availability: this.trainingState(building, unitType, gameState) }
                }
                const success = building.trainUnit(unitType) === "OK"
                return { success, availability: this.trainingState(building, unitType, gameState) }
            }
        }
    }
}
