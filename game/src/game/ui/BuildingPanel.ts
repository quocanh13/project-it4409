import type { Scene } from 'phaser'
import { getProductionUnits, ProductionUnitConfig, ProductionUnitType } from '../configs/production'
import { ResourceStore } from '../economy/ResourceStore'
import { Building } from '../entities/buildings/Building'
import { resourceEntries, spriteIcon } from './assets'

export const PRODUCTION_QUEUE_LIMIT = 3

export interface ProductionQueueItem {
    unit: ProductionUnitConfig
    progress: number
}

const roles: Record<string, string> = {
    CASTLE: 'Trung tâm của căn cứ.',
    HOUSE1: 'Tăng sức chứa dân cư.',
    HOUSE2: 'Tăng sức chứa dân cư.',
    HOUSE3: 'Tăng sức chứa dân cư.',
    TOWER: 'Phòng thủ và kiểm soát khu vực.',
    CAVE: 'Hang của sinh vật hoang dã.'
}

export class BuildingPanel {
    private readonly root = document.createElement('section')
    private readonly cards = document.createElement('div')
    private readonly queueTitle = document.createElement('strong')
    private readonly queue = document.createElement('div')
    private readonly status = document.createElement('p')
    private readonly slots = Array.from({ length: PRODUCTION_QUEUE_LIMIT }, () => ({
        root: document.createElement('div'),
        label: document.createElement('span'),
        progress: document.createElement('progress'),
        time: document.createElement('span'),
        unit: undefined as ProductionUnitConfig | undefined
    }))
    private selectedBuilding?: Building
    private buttons: { unit: ProductionUnitConfig, button: HTMLButtonElement, note: HTMLElement }[] = []

    constructor(
        private readonly scene: Scene,
        host: HTMLElement,
        private readonly resources: ResourceStore,
        private readonly playerFaction: number,
        private readonly onProduce: (building: Building, unitType: ProductionUnitType) => boolean,
        private readonly getQueue: (building: Building) => ProductionQueueItem[]
    ) {
        this.root.className = 'production'
        this.root.hidden = true
        this.cards.className = 'training-cards'
        this.queue.className = 'queue-slots'
        this.queueTitle.className = 'queue-heading'
        this.status.className = 'training-status'
        this.status.setAttribute('role', 'status')

        for (const slot of this.slots) {
            slot.root.className = 'queue-slot'
            slot.progress.max = 1
            slot.root.append(slot.label, slot.time, slot.progress)
            this.queue.append(slot.root)
        }

        this.root.append(this.cards, this.queueTitle, this.queue, this.status)
        host.append(this.root)
        this.resources.on('changed', this.refresh, this)
    }

    setBuilding(building?: Building): void {
        if (this.selectedBuilding === building) return
        this.selectedBuilding = building
        this.root.hidden = !building
        this.cards.replaceChildren()
        this.status.textContent = ''
        this.buttons = []
        for (const slot of this.slots) {
            slot.unit = undefined
            slot.root.querySelector('canvas')?.remove()
        }
        if (!building) return

        const buildingType = building.getBuildingType()
        const owned = building.factionId === this.playerFaction
        const units = owned ? getProductionUnits(buildingType) : []
        if (!units.length) {
            const description = document.createElement('p')
            description.className = 'selection-hint'
            const role = buildingType ?? building.texture.key.split('-', 1)[0].toUpperCase()
            description.textContent = roles[role] ?? (owned ? 'Công trình này không huấn luyện đơn vị.' : 'Công trình của phe khác.')
            this.cards.append(description)
        } else {
            for (const unit of units) this.addUnitCard(building, unit)
        }
        this.queueTitle.hidden = this.queue.hidden = this.status.hidden = !units.length
        this.refresh()
    }

    refresh(): void {
        const building = this.selectedBuilding
        if (!building?.active || !this.buttons.length) return
        const jobs = this.getQueue(building)
        const resources = this.resources.getSnapshot()
        this.queueTitle.textContent = `Huấn luyện · ${jobs.length}/${PRODUCTION_QUEUE_LIMIT}`

        for (const { unit, button, note } of this.buttons) {
            const missing = resourceEntries.flatMap(({ key, name }) => {
                const amount = (unit.cost[key] ?? 0) - resources[key]
                return amount > 0 ? [`${amount} ${name.toLowerCase()}`] : []
            })
            const reason = jobs.length >= PRODUCTION_QUEUE_LIMIT
                ? 'Đã đủ 3 ô'
                : missing.length ? `Thiếu ${missing.join(', ')}` : ''
            button.disabled = Boolean(reason)
            note.textContent = reason
        }

        this.slots.forEach((slot, index) => {
            const job = jobs[index]
            if (slot.unit !== job?.unit) {
                slot.unit = job?.unit
                slot.root.querySelector('canvas')?.remove()
                if (job) slot.root.prepend(spriteIcon(this.scene, job.unit.getTextureKey(building.getColor() ?? 'BLUE')))
            }
            slot.root.classList.toggle('occupied', Boolean(job))
            slot.label.textContent = job?.unit.name ?? 'Ô trống'
            slot.time.textContent = job
                ? job.progress >= 1 ? 'Chờ chỗ' : `${Math.ceil(job.unit.duration * (1 - job.progress))}s`
                : ''
            slot.progress.hidden = !job
            slot.progress.value = job?.progress ?? 0
            slot.progress.setAttribute('aria-label', `Tiến độ ${slot.label.textContent}`)
        })
    }

    destroy(): void {
        this.resources.off('changed', this.refresh, this)
        this.root.remove()
    }

    private addUnitCard(building: Building, unit: ProductionUnitConfig): void {
        const card = document.createElement('div')
        card.className = 'training-card'
        const portrait = spriteIcon(this.scene, unit.getTextureKey(building.getColor() ?? 'BLUE'))
        const name = document.createElement('strong')
        name.textContent = unit.name
        name.title = unit.description
        const cost = document.createElement('div')
        cost.className = 'training-cost'
        for (const { key, name, icon } of resourceEntries) {
            const amount = unit.cost[key]
            if (!amount) continue
            const item = document.createElement('span')
            const image = document.createElement('img')
            image.src = icon
            image.alt = name
            item.append(image, String(amount))
            cost.append(item)
        }
        const duration = document.createElement('span')
        duration.textContent = `${unit.duration}s`
        duration.title = 'Thời gian huấn luyện'
        cost.append(duration)

        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'game-button training-button'
        button.textContent = 'Huấn luyện'
        button.setAttribute('aria-label', `Huấn luyện ${unit.name}`)
        const note = document.createElement('small')
        note.className = 'training-note'
        button.addEventListener('click', () => {
            const success = this.onProduce(building, unit.type)
            this.refresh()
            this.status.textContent = success ? `${unit.name} đang được huấn luyện.` : 'Không thể huấn luyện đơn vị này.'
        })

        card.append(portrait, name, cost, button, note)
        this.cards.append(card)
        this.buttons.push({ unit, button, note })
    }
}
