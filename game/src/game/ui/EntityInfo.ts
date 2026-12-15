import './entity-info.css'

export interface Resources {
    wood: number
    gold: number
    meat: number
}

const iconFolder = import.meta.env.BASE_URL + 'assets/ui elements/ui elements/icons/'
export const resourceEntries = [
    { key: 'wood', name: 'Gỗ', icon: iconFolder + 'icon_02.png' },
    { key: 'gold', name: 'Vàng', icon: iconFolder + 'icon_03.png' },
    { key: 'meat', name: 'Thịt', icon: iconFolder + 'icon_04.png' }
] as const

export interface HealthData {
    current: number
    max: number
}

interface EntityInfoData {
    name: string
    icon?: string
    iconFrameSize?: number
    health: HealthData
}

export interface UnitInfoData extends EntityInfoData {
    damage: number
    speed: number
    attackRange: number
    attackDelayMs: number
}

export interface ResourceInfoData extends EntityInfoData {
    resourceName: string
    remaining: number
    maximum: number
}

export interface SpawnUnitData extends UnitInfoData {
    id: string
    capacity: number
    cost: Resources
}

export interface TrainingAvailability {
    capacity: { used: number, max: number }
    resources: Resources
}

export interface BuildingTrainingData {
    units: readonly SpawnUnitData[]
    availability: TrainingAvailability
    onSpawn: (unitId: string) => { success: boolean, availability: TrainingAvailability }
}

export interface BuildingInfoData extends EntityInfoData {
    description?: string
    training?: BuildingTrainingData
}

const numeric = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
let nextTabId = 0

function node<K extends keyof HTMLElementTagNameMap>(tag: K, classes?: string, text?: string): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag)
    if (classes) element.className = classes
    if (text !== undefined) element.textContent = text
    return element
}

function portrait(source: string, frameSize?: number): HTMLElement {
    const art = node('span', 'entity-info-portrait')
    const image = node('img')
    image.src = source
    image.alt = ''
    if (frameSize) {
        art.classList.add('entity-info-sprite-portrait')
        image.addEventListener('load', () => {
            const scale = art.clientWidth / frameSize
            image.style.width = `${image.naturalWidth * scale}px`
            image.style.height = `${image.naturalHeight * scale}px`
        })
    }
    art.append(image)
    return art
}

function shell(kind: string, { name, icon, iconFrameSize }: EntityInfoData): HTMLElement {
    const root = node('section', 'entity-info')
    root.setAttribute('aria-label', name)
    const header = node('header', 'entity-info-header')
    if (icon) header.append(portrait(icon, iconFrameSize))
    const heading = node('div')
    heading.append(node('p', 'entity-info-kind', kind), node('h2', undefined, name))
    header.append(heading)
    root.append(header)
    return root
}

function meter(label: string, current: number, max: number, style = ''): HTMLElement {
    const wrapper = node('div', `entity-info-meter ${style}`.trim())
    const caption = node('div', 'entity-info-meter-caption')
    caption.append(node('span', undefined, label), node('strong', undefined, `${numeric.format(current)} / ${numeric.format(max)}`))
    const progress = node('progress')
    progress.max = Math.max(1, max)
    progress.value = current
    progress.setAttribute('aria-label', label)
    wrapper.append(caption, progress)
    return wrapper
}

function stats(fields: readonly (readonly [label: string, value: string])[]): HTMLDListElement {
    const list = node('dl', 'entity-info-stats')
    for (const [label, value] of fields) {
        const row = node('div')
        row.append(node('dt', undefined, label), node('dd', undefined, value))
        list.append(row)
    }
    return list
}

function unitStats(unit: UnitInfoData, capacity?: number): HTMLElement {
    const fields = [
        ['Sát thương', numeric.format(unit.damage)],
        ['Tốc độ', `${numeric.format(unit.speed)} px/s`],
        ['Tầm đánh', `${numeric.format(unit.attackRange)} px`],
        ['Độ trễ tấn công', `${numeric.format(unit.attackDelayMs)} ms`]
    ] as [string, string][]
    if (capacity !== undefined) fields.push(['Sức chứa cần', numeric.format(capacity)])
    const body = node('div', 'entity-info-body')
    body.append(meter('HP', unit.health.current, unit.health.max), stats(fields))
    return body
}

export function createUnitInfo(data: UnitInfoData): HTMLElement {
    const element = shell('Đơn vị', data)
    element.append(unitStats(data))
    return element
}

export function createResourceInfo(data: ResourceInfoData): HTMLElement {
    const element = shell('Tài nguyên', data)
    const body = node('div', 'entity-info-body')
    body.append(
        meter('HP', data.health.current, data.health.max),
        meter(data.resourceName, data.remaining, data.maximum, 'entity-info-resource-meter')
    )
    element.append(body)
    return element
}

function trainingCosts(cost: Resources): HTMLUListElement {
    const list = node('ul', 'entity-info-costs')
    list.setAttribute('aria-label', 'Chi phí huấn luyện')
    for (const { key, name, icon } of resourceEntries) {
        const item = node('li')
        const image = node('img')
        image.src = icon
        image.alt = ''
        item.append(image, node('span', undefined, name), node('strong', undefined, numeric.format(cost[key])))
        list.append(item)
    }
    return list
}

function trainingShortages(unit: SpawnUnitData, state: TrainingAvailability): string[] {
    const free = Math.max(0, state.capacity.max - state.capacity.used)
    const missing = unit.capacity > free
        ? [`Thiếu sức chứa (${numeric.format(free)} còn trống, cần ${numeric.format(unit.capacity)})`]
        : []
    for (const { key, name } of resourceEntries) {
        const difference = unit.cost[key] - state.resources[key]
        if (difference > 0) missing.push(`Thiếu ${numeric.format(difference)} ${name.toLocaleLowerCase('vi-VN')}`)
    }
    return missing
}

function createTrainingPane(data: BuildingTrainingData) {
    const pane = node('div', 'entity-info-body entity-info-training')
    const choices = node('div', 'entity-info-unit-choices')
    choices.setAttribute('role', 'group')
    choices.setAttribute('aria-label', 'Chọn đơn vị')
    const details = node('div', 'entity-info-training-details')
    const capacity = node('p', 'entity-info-capacity')
    const status = node('div', 'entity-info-training-status')
    status.setAttribute('role', 'status')
    status.setAttribute('aria-live', 'polite')
    const button = node('button', 'entity-info-button entity-info-train-button', 'Huấn luyện')
    button.type = 'button'
    const action = node('div', 'entity-info-training-action')
    action.append(status, button)
    pane.append(choices, details, capacity, action)

    let selected = data.units[0]
    let availability = data.availability
    const unitButtons = data.units.map(unit => {
        const choice = node('button', 'entity-info-choice', unit.name)
        choice.type = 'button'
        if (unit.icon) choice.prepend(portrait(unit.icon, unit.iconFrameSize))
        choice.addEventListener('click', () => {
            selected = unit
            showSelection()
        })
        choices.append(choice)
        return { unit, choice }
    })

    function updateAvailability(state: TrainingAvailability, message?: string): void {
        availability = state
        capacity.textContent = `Sức chứa đang dùng ${numeric.format(state.capacity.used)} / ${numeric.format(state.capacity.max)}`
        const missing = trainingShortages(selected, state)
        button.disabled = missing.length > 0
        status.classList.toggle('is-blocked', missing.length > 0)
        status.replaceChildren()
        if (message) status.append(node('p', undefined, message))
        if (missing.length) {
            const reasons = node('ul')
            for (const reason of missing) reasons.append(node('li', undefined, reason))
            status.append(reasons)
        }
    }

    function showSelection(): void {
        for (const { unit, choice } of unitButtons) choice.setAttribute('aria-pressed', String(unit === selected))
        details.replaceChildren(unitStats(selected, selected.capacity), trainingCosts(selected.cost))
        button.setAttribute('aria-label', `Huấn luyện ${selected.name}`)
        updateAvailability(availability)
    }

    button.addEventListener('click', () => {
        if (trainingShortages(selected, availability).length) return
        const result = data.onSpawn(selected.id)
        updateAvailability(result.availability, result.success
            ? `Đã yêu cầu huấn luyện ${selected.name}.`
            : `Chưa thể huấn luyện ${selected.name}.`)
    })
    showSelection()
    return { pane, updateAvailability }
}

export function createBuildingInfo(data: BuildingInfoData): {
    element: HTMLElement,
    updateTrainingAvailability?: (state: TrainingAvailability) => void
} {
    const element = shell('Công trình', data)
    const details = node('div', 'entity-info-body')
    details.append(meter('HP', data.health.current, data.health.max))
    if (data.description) details.append(node('p', 'entity-info-description', data.description))
    if (!data.training?.units.length) {
        element.append(details)
        return { element }
    }

    const training = createTrainingPane(data.training)
    const tabList = node('div', 'entity-info-tabs')
    tabList.setAttribute('role', 'tablist')
    tabList.setAttribute('aria-label', `Công trình ${data.name}`)
    const id = `entity-info-${++nextTabId}`
    const tabs = [
        { trigger: node('button', undefined, 'Thông tin'), pane: details },
        { trigger: node('button', undefined, 'Huấn luyện'), pane: training.pane }
    ]
    function selectTab(active: number): void {
        tabs.forEach(({ trigger, pane }, index) => {
            trigger.setAttribute('aria-selected', String(index === active))
            trigger.tabIndex = index === active ? 0 : -1
            pane.hidden = index !== active
        })
    }
    tabs.forEach(({ trigger, pane }, index) => {
        trigger.id = `${id}-tab-${index}`
        trigger.type = 'button'
        trigger.setAttribute('role', 'tab')
        pane.id = `${id}-panel-${index}`
        trigger.setAttribute('aria-controls', pane.id)
        pane.setAttribute('role', 'tabpanel')
        pane.setAttribute('aria-labelledby', trigger.id)
        pane.tabIndex = 0
        trigger.addEventListener('click', () => selectTab(index))
        trigger.addEventListener('keydown', event => {
            const target = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
                : event.key === 'ArrowLeft' ? (index - 1 + tabs.length) % tabs.length
                    : event.key === 'ArrowRight' ? (index + 1) % tabs.length : -1
            if (target < 0) return
            event.preventDefault()
            selectTab(target)
            tabs[target].trigger.focus()
        })
        tabList.append(trigger)
    })
    selectTab(0)
    element.append(tabList, details, training.pane)
    return { element, updateTrainingAvailability: training.updateAvailability }
}
