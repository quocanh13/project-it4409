import type { GameState } from '../scenes/GameState'
import {
    PLACEABLE_BUILDINGS,
    PLACEABLE_BUILDING_TYPES,
    PlaceableBuildingType
} from '../configs/buildable'
import './frames.css'
import './game-hud.css'
import { resourceEntries } from './assets'

/** Screen-space controls: the state of the faction and the buildings that can be placed. */
export class GameHUD {
    private root = document.createElement('div')
    private resources = document.createElement('div')
    private capacities = document.createElement('div')
    private buildingButtons = new Map<PlaceableBuildingType, HTMLButtonElement>()
    private resourceValues = new Map<string, HTMLElement>()

    constructor(onSelectBuilding: (type: PlaceableBuildingType) => void, onShowUnits: (onTop: boolean) => void) {
        this.root.className = 'game-hud'
        this.root.dataset.gameUi = ''

        const state = document.createElement('aside')
        state.className = 'game-hud-state'
        state.setAttribute('aria-label', 'Trạng thái trận đấu')
        this.resources.className = 'game-hud-resources'
        for (const resource of resourceEntries) {
            const item = document.createElement('span')
            item.className = 'game-hud-resource'
            const icon = document.createElement('img')
            icon.src = resource.icon
            icon.alt = resource.name
            const value = document.createElement('strong')
            value.textContent = '0'
            item.append(icon, value)
            this.resources.append(item)
            this.resourceValues.set(resource.key, value)
        }
        state.append(this.resources, this.capacities)

        const buildingPanel = document.createElement('aside')
        buildingPanel.className = 'game-hud-buildings'
        buildingPanel.setAttribute('aria-label', 'Chọn công trình để xây')
        const heading = document.createElement('h2')
        heading.textContent = 'Xây công trình'
        const toggle = document.createElement('button')
        toggle.type = 'button'
        toggle.className = 'game-hud-build-toggle'
        toggle.textContent = 'Thu gọn'
        toggle.setAttribute('aria-expanded', 'true')
        toggle.addEventListener('click', () => {
            const collapsed = buildingPanel.classList.toggle('is-collapsed')
            toggle.textContent = collapsed ? 'Mở' : 'Thu gọn'
            toggle.setAttribute('aria-expanded', String(!collapsed))
        })
        const list = document.createElement('div')
        list.className = 'game-hud-building-list'
        for (const type of PLACEABLE_BUILDING_TYPES) {
            const config = PLACEABLE_BUILDINGS[type]
            const button = document.createElement('button')
            button.type = 'button'
            const label = document.createElement('strong')
            label.textContent = config.label
            const cost = document.createElement('span')
            cost.className = 'game-hud-building-cost'
            for (const resource of resourceEntries) {
                const amount = config.properties[resource.key.toUpperCase() as 'WOOD' | 'GOLD' | 'MEAT']
                if (!amount) continue
                const chip = document.createElement('span')
                const icon = document.createElement('img')
                icon.src = resource.icon
                icon.alt = resource.name
                chip.append(icon, document.createTextNode(String(amount)))
                cost.append(chip)
            }
            button.append(label, cost)
            button.setAttribute('aria-pressed', 'false')
            button.title = `Chọn ${config.label} rồi click vào bản đồ để đặt, gần nhà của bạn (xây mất ${config.properties.BUILD_TIME} giây). Click lần nữa để hủy chọn.`
            button.addEventListener('click', () => onSelectBuilding(type))
            list.append(button)
            this.buildingButtons.set(type, button)
        }
        const header = document.createElement('div')
        header.className = 'game-hud-build-header'
        header.append(heading, toggle)
        buildingPanel.append(header, list)

        const showUnit = document.createElement('button')
        showUnit.type = 'button'
        showUnit.className = 'game-hud-show-unit'
        showUnit.textContent = 'Show Unit'
        showUnit.title = 'Vẽ lính đè lên nhà và cây để không bị che khuất. Click lần nữa để tắt.'
        showUnit.setAttribute('aria-pressed', 'false')
        showUnit.addEventListener('click', () => {
            const onTop = showUnit.getAttribute('aria-pressed') !== 'true'
            showUnit.setAttribute('aria-pressed', String(onTop))
            onShowUnits(onTop)
        })

        this.root.append(state, buildingPanel, showUnit)
        ;(document.getElementById('app') ?? document.body).append(this.root)
    }

    /** Marks the building that is waiting to be placed, or none. */
    setSelectedBuilding(type: PlaceableBuildingType | null): void {
        for (const [buttonType, button] of this.buildingButtons)
            button.setAttribute('aria-pressed', String(buttonType === type))
    }

    update(gameState: GameState): void {
        for (const key of ['wood', 'gold', 'meat'] as const) {
            const value = String(gameState[key])
            const element = this.resourceValues.get(key)
            if (element && element.textContent !== value) element.textContent = value
        }
        for (const [type, button] of this.buildingButtons)
            button.disabled = gameState.canBuild(PLACEABLE_BUILDINGS[type].properties) !== 'OK'

        const capacity = [
            ['Cung', gameState.archeryCapacity], ['Trại', gameState.barrackCapacity],
            ['Tu viện', gameState.monasteryCapacity], ['Nhà', gameState.houseCapacity],
            ['Hang', gameState.caveCapacity], ['Goblin', gameState.goblinHutCapacity],
            ['Cá', gameState.fishHutCapacity]
        ].map(([name, value]) => {
            const amount = value as { current: number, max: number }
            return `${name} ${amount.current}/${amount.max}`
        }).join('  ·  ')
        if (this.capacities.textContent !== capacity) this.capacities.textContent = capacity
    }

    destroy(): void { this.root.remove() }
}
