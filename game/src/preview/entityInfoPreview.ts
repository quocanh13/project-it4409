import {
    createBuildingInfo, createResourceInfo, createUnitInfo, resourceEntries,
    type HealthData, type SpawnUnitData, type TrainingAvailability
} from '../game/ui/EntityInfo'

const assetRoot = import.meta.env.BASE_URL + 'assets/'
const humanAvatars = assetRoot + 'ui elements/ui elements/human avatars/'
const scenarios = [
    { key: 'ready', label: 'Đủ điều kiện' },
    { key: 'capacity', label: 'Thiếu sức chứa' },
    { key: 'gold', label: 'Thiếu vàng' },
    { key: 'meat', label: 'Thiếu thịt' },
    { key: 'wood', label: 'Thiếu gỗ' },
    { key: 'all', label: 'Thiếu cả sức chứa và tài nguyên' }
] as const
type Scenario = typeof scenarios[number]['key']

function between(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min
}

function randomHealth(min: number, max: number): HealthData {
    const total = between(min, max)
    return { current: between(Math.ceil(total * .35), total), max: total }
}

function sampleTroops(): SpawnUnitData[] {
    return [
        {
            id: 'warrior', name: 'Bộ binh', icon: humanAvatars + 'avatars_01.png',
            health: randomHealth(460, 640), damage: between(18, 28), speed: between(75, 100),
            attackRange: between(5, 12), attackDelayMs: between(800, 1100),
            capacity: 1, cost: { wood: between(25, 36), gold: between(16, 28), meat: between(8, 15) }, trainSeconds: 5
        },
        {
            id: 'lancer', name: 'Lính giáo', icon: humanAvatars + 'avatars_02.png',
            health: randomHealth(350, 460), damage: between(23, 33), speed: between(70, 90),
            attackRange: between(55, 75), attackDelayMs: between(900, 1250),
            capacity: 2, cost: { wood: between(34, 48), gold: between(29, 44), meat: between(12, 24) }, trainSeconds: 5
        }
    ]
}

function sampleAvailability(scenario: Scenario): TrainingAvailability {
    return {
        capacity: { used: scenario === 'capacity' || scenario === 'all' ? 10 : between(2, 6), max: 10 },
        resources: {
            wood: scenario === 'wood' || scenario === 'all' ? between(0, 7) : between(75, 130),
            gold: scenario === 'gold' || scenario === 'all' ? between(0, 7) : between(65, 115),
            meat: scenario === 'meat' || scenario === 'all' ? between(0, 5) : between(36, 68)
        }
    }
}

export function showEntityInfoPreview(host: HTMLElement): void {
    host.classList.add('entity-ui-preview-host')
    const page = document.createElement('main')
    page.className = 'entity-ui-preview'
    const header = document.createElement('header')
    header.className = 'entity-ui-preview-header'
    const heading = document.createElement('h1')
    heading.textContent = 'Thông tin thực thể'
    const actions = document.createElement('div')
    actions.className = 'entity-ui-preview-actions'
    const label = document.createElement('label')
    const select = document.createElement('select')
    for (const { key, label } of scenarios) select.add(new Option(label, key))
    label.append('Kho mẫu', select)
    const randomize = document.createElement('button')
    randomize.className = 'entity-info-button'
    randomize.type = 'button'
    randomize.textContent = 'Đổi dữ liệu mẫu'
    actions.append(label, randomize)
    header.append(heading, actions)
    const grid = document.createElement('div')
    grid.className = 'entity-ui-preview-grid'
    page.append(header, grid)
    host.replaceChildren(page)
    document.title = 'Xem thử UI thực thể'

    let availability = sampleAvailability('ready')
    let building: ReturnType<typeof createBuildingInfo>

    function render(): void {
        const troops = sampleTroops()
        const maximum = between(140, 300)
        building = createBuildingInfo({
            name: 'Doanh trại',
            icon: assetRoot + 'buildings/blue buildings/barracks.png',
            health: randomHealth(3500, 4200),
            description: 'Huấn luyện bộ binh và lính giáo.',
            training: {
                units: troops, availability,
                onSpawn: id => {
                    const unit = troops.find(candidate => candidate.id === id)
                    if (!unit || availability.capacity.used + unit.capacity > availability.capacity.max ||
                        resourceEntries.some(({ key }) => availability.resources[key] < unit.cost[key])) {
                        return { success: false, availability }
                    }

                    availability = {
                        capacity: { ...availability.capacity, used: availability.capacity.used + unit.capacity },
                        resources: {
                            wood: availability.resources.wood - unit.cost.wood,
                            gold: availability.resources.gold - unit.cost.gold,
                            meat: availability.resources.meat - unit.cost.meat
                        }
                    }
                    return { success: true, availability }
                }
            }
        })
        grid.replaceChildren(
            createUnitInfo(troops[0]),
            building.element,
            createResourceInfo({
                name: 'Đá vàng', resourceName: 'Vàng',
                icon: resourceEntries.find(entry => entry.key === 'gold')?.icon,
                health: randomHealth(320, 540),
                maximum, remaining: between(0, maximum)
            })
        )
    }

    select.addEventListener('change', () => {
        availability = sampleAvailability(select.value as Scenario)
        building.updateTrainingAvailability?.(availability)
    })
    randomize.addEventListener('click', () => {
        availability = sampleAvailability(select.value as Scenario)
        const trainingWasOpen = Boolean(grid.querySelector('.entity-info-training:not([hidden])'))
        render()
        if (trainingWasOpen) grid.querySelectorAll<HTMLButtonElement>('[role=tab]')[1]?.click()
    })
    render()
}
