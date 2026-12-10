import type { GameState } from '../scenes/GameState'
import {
    PLACEABLE_BUILDINGS,
    PLACEABLE_BUILDING_TYPES,
    PlaceableBuildingType
} from '../configs/buildable'
import './game-hud.css'

/** Screen-space controls: the state of the faction and the buildings that can be placed. */
export class GameHUD {
    private root = document.createElement('div')
    private resources = document.createElement('div')
    private capacities = document.createElement('div')
    private buildingButtons = new Map<PlaceableBuildingType, HTMLButtonElement>()

    constructor(onSelectBuilding: (type: PlaceableBuildingType) => void) {
        this.root.className = 'game-hud'
        this.root.dataset.gameUi = ''

        const state = document.createElement('aside')
        state.className = 'game-hud-state'
        state.setAttribute('aria-label', 'Trạng thái trận đấu')
        state.append(this.resources, this.capacities)

        const buildingPanel = document.createElement('aside')
        buildingPanel.className = 'game-hud-buildings'
        buildingPanel.setAttribute('aria-label', 'Chọn công trình để xây')
        const heading = document.createElement('h2')
        heading.textContent = 'Xây công trình'
        const list = document.createElement('div')
        list.className = 'game-hud-building-list'
        for (const type of PLACEABLE_BUILDING_TYPES) {
            const config = PLACEABLE_BUILDINGS[type]
            const button = document.createElement('button')
            button.type = 'button'
            button.textContent = config.label
            button.setAttribute('aria-pressed', 'false')
            button.title = `Chọn ${config.label} rồi click vào bản đồ để đặt. Click lần nữa để hủy chọn.`
            button.addEventListener('click', () => onSelectBuilding(type))
            list.append(button)
            this.buildingButtons.set(type, button)
        }
        buildingPanel.append(heading, list)

        const showUnit = document.createElement('button')
        showUnit.type = 'button'
        showUnit.className = 'game-hud-show-unit'
        showUnit.textContent = 'Show Unit'
        showUnit.title = 'Giao diện nút; chức năng đổi depth sẽ được thêm sau'
        showUnit.disabled = true

        this.root.append(state, buildingPanel, showUnit)
        ;(document.getElementById('app') ?? document.body).append(this.root)
    }

    /** Marks the building that is waiting to be placed, or none. */
    setSelectedBuilding(type: PlaceableBuildingType | null): void {
        for (const [buttonType, button] of this.buildingButtons)
            button.setAttribute('aria-pressed', String(buttonType === type))
    }

    update(gameState: GameState): void {
        const resources = `Gỗ ${gameState.wood}  ·  Vàng ${gameState.gold}  ·  Thịt ${gameState.meat}`
        if (this.resources.textContent !== resources) this.resources.textContent = resources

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
