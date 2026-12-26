import './frames.css'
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

type FrameSize = number | { width: number, height: number }

interface EntityInfoData {
    name: string
    icon?: string
    /** The icon is a spritesheet: the size of its frames (one number: square). Its first frame is shown. */
    iconFrameSize?: FrameSize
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
    trainSeconds: number
}

export interface TrainingAvailability {
    capacity: { used: number, max: number }
    resources: Resources
    /** Why the building takes no orders now, whatever it costs. */
    blocked?: string
}

/** The unit a building trains now: its name, how far it is (percent), and how many wait behind it. */
export interface TrainingProgress {
    name: string
    percent: number
    waiting: number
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

export function portrait(source: string, frameSize?: FrameSize): HTMLElement {
    const art = node('span', 'entity-info-portrait')
    const image = node('img')
    image.src = source
    image.alt = ''
    if (frameSize) {
        art.classList.add('entity-info-sprite-portrait')
        const { width, height } = typeof frameSize === 'number' ? { width: frameSize, height: frameSize } : frameSize
        const longest = Math.max(width, height)
        const percent = (part: number, whole: number) => `${part / whole * 100}%`
        image.addEventListener('load', () => {
            // In parts of the portrait, not pixels: it may not be on screen yet (a tab not opened).
            image.style.width = percent(image.naturalWidth, longest)
            image.style.height = percent(image.naturalHeight, longest)
            image.style.left = percent((longest - width) / 2, longest)
            image.style.top = percent((longest - height) / 2, longest)
            // Not the frames beside it.
            image.style.clipPath = `inset(0 ${percent(image.naturalWidth - width, image.naturalWidth)} ${percent(image.naturalHeight - height, image.naturalHeight)} 0)`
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

/** Which meters of a shown entity follow its live values (see setLiveMeter). */
export type LiveMeter = 'hp' | 'resource'

function meter(label: string, current: number, max: number, style = '', live?: LiveMeter): HTMLElement {
    const wrapper = node('div', `entity-info-meter ${style}`.trim())
    if (live) wrapper.dataset.live = live
    const caption = node('div', 'entity-info-meter-caption')
    caption.append(node('span', undefined, label), node('strong'))
    const progress = node('progress')
    progress.setAttribute('aria-label', label)
    wrapper.append(caption, progress)
    writeMeter(wrapper, current, max)
    return wrapper
}

function writeMeter(wrapper: Element, current: number, max: number): void {
    const value = wrapper.querySelector('.entity-info-meter-caption strong')
    const progress = wrapper.querySelector('progress')
    if (value) value.textContent = `${numeric.format(current)} / ${numeric.format(max)}`
    if (progress) {
        progress.max = Math.max(1, max)
        progress.value = current
    }
}

/** Updates the live meter of that kind inside root in place, without rebuilding the panel. */
export function setLiveMeter(root: ParentNode, live: LiveMeter, current: number, max: number): void {
    const wrapper = root.querySelector(`.entity-info-meter[data-live="${live}"]`)
    if (wrapper) writeMeter(wrapper, current, max)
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

/** live: the meter shows the shown unit's own HP (not a unit type offered for training). */
function unitStats(unit: UnitInfoData, trained?: SpawnUnitData, live = false): HTMLElement {
    const fields = [
        ['Sát thương', numeric.format(unit.damage)],
        ['Tốc độ', `${numeric.format(unit.speed)} px/s`],
        ['Tầm đánh', `${numeric.format(unit.attackRange)} px`],
        ['Độ trễ tấn công', `${numeric.format(unit.attackDelayMs)} ms`]
    ] as [string, string][]
    if (trained) fields.push(
        ['Sức chứa cần', numeric.format(trained.capacity)],
        ['Huấn luyện trong', `${numeric.format(trained.trainSeconds)} giây`]
    )
    const body = node('div', 'entity-info-body')
    body.append(meter('HP', unit.health.current, unit.health.max, '', live ? 'hp' : undefined), stats(fields))
    return body
}

export function createUnitInfo(data: UnitInfoData): HTMLElement {
    const element = shell('Đơn vị', data)
    element.append(unitStats(data, undefined, true))
    return element
}

export function createResourceInfo(data: ResourceInfoData): HTMLElement {
    const element = shell('Tài nguyên', data)
    const body = node('div', 'entity-info-body')
    body.append(
        meter('HP', data.health.current, data.health.max, '', 'hp'),
        meter(data.resourceName, data.remaining, data.maximum, 'entity-info-resource-meter', 'resource')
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
    const missing = state.blocked ? [state.blocked] : []
    if (unit.capacity > free)
        missing.push(`Thiếu sức chứa (${numeric.format(free)} còn trống, cần ${numeric.format(unit.capacity)})`)
    for (const { key, name } of resourceEntries) {
        const difference = unit.cost[key] - state.resources[key]
        if (difference > 0) missing.push(`Thiếu ${numeric.format(difference)} ${name.toLocaleLowerCase('vi-VN')}`)
    }
    return missing
}

/** The training tab (the units to choose from, the capacity and the queue) and, beside the building's panel, a panel of
 * its own for the chosen unit: its values, its price and the button that trains it. Hidden until a unit is chosen;
 * a click on the chosen unit closes it again. */
function createTrainingPane(data: BuildingTrainingData) {
    const pane = node('div', 'entity-info-body entity-info-training')
    const choices = node('div', 'entity-info-unit-choices')
    choices.setAttribute('role', 'group')
    choices.setAttribute('aria-label', 'Chọn đơn vị')
    const unitPanel = node('section', 'entity-info entity-info-unit-panel')
    unitPanel.hidden = true
    const details = node('div', 'entity-info-training-details')
    const capacity = node('p', 'entity-info-capacity')
    const status = node('div', 'entity-info-training-status')
    status.setAttribute('role', 'status')
    status.setAttribute('aria-live', 'polite')
    const button = node('button', 'entity-info-button entity-info-train-button', 'Huấn luyện')
    button.type = 'button'
    const action = node('div', 'entity-info-training-action')
    action.append(status, button)
    const queue = node('div', 'entity-info-queue')
    queue.hidden = true
    const queueText = node('span')
    const queueBar = node('progress')
    queueBar.max = 100
    queue.append(queueText, queueBar)
    pane.append(choices, capacity, queue)

    let selected: SpawnUnitData | undefined
    let isOpen = false
    let availability = data.availability
    let notice: string | undefined
    const unitButtons = data.units.map(unit => {
        const choice = node('button', 'entity-info-choice', unit.name)
        choice.type = 'button'
        if (unit.icon) choice.prepend(portrait(unit.icon, unit.iconFrameSize))
        choice.addEventListener('click', () => {
            selected = selected === unit ? undefined : unit
            showSelection()
        })
        choices.append(choice)
        return { unit, choice }
    })

    function updateAvailability(state: TrainingAvailability, message?: string): void {
        notice = message
        renderAvailability(state)
    }

    /** Follows the faction's resources and capacity; keeps the last notice on screen. */
    function refreshAvailability(state: TrainingAvailability): void {
        renderAvailability(state)
    }

    function showProgress(progress?: TrainingProgress): void {
        queue.hidden = !progress
        if (!progress) return
        queueText.textContent = `Đang huấn luyện ${progress.name}${progress.waiting ? ` · ${progress.waiting} chờ` : ''}`
        queueBar.value = progress.percent
        queueBar.setAttribute('aria-label', queueText.textContent)
    }

    function renderAvailability(state: TrainingAvailability): void {
        availability = state
        capacity.textContent = `Sức chứa đang dùng ${numeric.format(state.capacity.used)} / ${numeric.format(state.capacity.max)}`
        if (!selected) return
        const missing = trainingShortages(selected, state)
        button.disabled = missing.length > 0
        status.classList.toggle('is-blocked', missing.length > 0)
        status.replaceChildren()
        if (notice) status.append(node('p', undefined, notice))
        if (missing.length) {
            const reasons = node('ul')
            for (const reason of missing) reasons.append(node('li', undefined, reason))
            status.append(reasons)
        }
    }

    function showSelection(): void {
        for (const { unit, choice } of unitButtons) choice.setAttribute('aria-pressed', String(unit === selected))
        showPanel()
        if (!selected) return
        const body = node('div', 'entity-info-body')
        details.replaceChildren(unitStats(selected, selected), trainingCosts(selected.cost))
        body.append(details, action)
        const { name, icon, iconFrameSize, health } = selected
        const unitShell = shell('Huấn luyện', { name, icon, iconFrameSize, health })
        unitPanel.setAttribute('aria-label', `Huấn luyện ${name}`)
        unitPanel.replaceChildren(...unitShell.children, body)
        button.setAttribute('aria-label', `Huấn luyện ${name}`)
        updateAvailability(availability)
    }

    function showPanel(): void {
        unitPanel.hidden = !isOpen || !selected
    }

    /** The training tab is shown, or not: the unit's panel goes with it. */
    function setOpen(open: boolean): void {
        isOpen = open
        showPanel()
    }

    button.addEventListener('click', () => {
        if (!selected || trainingShortages(selected, availability).length) return
        const result = data.onSpawn(selected.id)
        updateAvailability(result.availability, result.success
            ? `Đã xếp ${selected.name} vào hàng huấn luyện.`
            : `Chưa thể huấn luyện ${selected.name}.`)
    })
    showSelection()
    renderAvailability(availability)
    return { pane, unitPanel, setOpen, updateAvailability, refreshAvailability, showProgress }
}

export function createBuildingInfo(data: BuildingInfoData): {
    element: HTMLElement,
    updateTrainingAvailability?: (state: TrainingAvailability) => void,
    refreshTrainingAvailability?: (state: TrainingAvailability) => void,
    showTrainingProgress?: (progress?: TrainingProgress) => void
} {
    const element = shell('Công trình', data)
    const details = node('div', 'entity-info-body')
    details.append(meter('HP', data.health.current, data.health.max, '', 'hp'))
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
        training.setOpen(tabs[active].pane === training.pane)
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
    const group = node('div', 'entity-info-group')
    group.append(element, training.unitPanel)
    return {
        element: group,
        updateTrainingAvailability: training.updateAvailability,
        refreshTrainingAvailability: training.refreshAvailability,
        showTrainingProgress: training.showProgress
    }
}
