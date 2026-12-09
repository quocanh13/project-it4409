import type { GameState } from '../scenes/GameState'
import './game-hud.css'

const buildings = [
    'Trại cung', 'Doanh trại', 'Lâu đài', 'Nhà dân',
    'Tu viện', 'Tháp canh', 'Lều Goblin', 'Hang quái'
]

/** Screen-space controls. Building placement and Show Unit are intentionally UI-only. */
export class GameHUD {
    private root = document.createElement('div')
    private resources = document.createElement('div')
    private capacities = document.createElement('div')

    constructor() {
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
        for (const name of buildings) {
            const button = document.createElement('button')
            button.type = 'button'
            button.textContent = name
            button.setAttribute('aria-pressed', 'false')
            button.title = 'Giao diện chọn công trình; chưa có thao tác đặt công trình'
            button.addEventListener('click', () => {
                for (const option of list.querySelectorAll('button'))
                    option.setAttribute('aria-pressed', String(option === button))
            })
            list.append(button)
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
