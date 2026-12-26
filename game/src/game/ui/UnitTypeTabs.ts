import type { Unit } from '../entities/units/Unit'
import type { UnitType } from '../types/units'
import { collapsibleHeader, element } from './dom'
import { portrait } from './EntityInfo'
import { UNIT_META } from './EntityInfoPanel'

const UNIT_TYPES = Object.keys(UNIT_META) as UnitType[]

/** One button per type of unit the player has. It is on while at least one unit of the type is selected. */
export class UnitTypeTabs {
    readonly root = element('aside', 'game-hud-unit-types')
    private buttons = new Map<UnitType, { button: HTMLButtonElement, count: HTMLElement }>()

    constructor(onToggle: (type: UnitType) => void) {
        this.root.setAttribute('aria-label', 'Chọn lính theo loại')
        this.root.hidden = true
        const list = element('div', 'game-hud-unit-type-list')
        this.root.append(collapsibleHeader(this.root, 'Chọn lính'), list)
        // All of them from the start, hidden: the types keep their order whichever comes first.
        for (const type of UNIT_TYPES) {
            const { name, icon, iconFrameSize } = UNIT_META[type]
            const button = element('button')
            button.type = 'button'
            button.hidden = true
            button.dataset.unitType = type
            button.title = `Chọn thêm tất cả ${name}. Khi đang có ${name} được chọn: bỏ chọn tất cả ${name}.`
            button.setAttribute('aria-pressed', 'false')
            if (icon) button.append(portrait(icon, iconFrameSize))
            const count = element('strong')
            button.append(element('span', 'game-hud-unit-type-name', name), count)
            button.addEventListener('click', () => onToggle(type))
            this.buttons.set(type, { button, count })
            list.append(button)
        }
    }

    /** Called every frame: touches the DOM only where a number changed. */
    update(units: readonly Unit[], selected: readonly Unit[]): void {
        const total = countTypes(units)
        const chosen = countTypes(selected)
        this.root.hidden = total.size === 0
        for (const [type, { button, count }] of this.buttons) {
            const all = total.get(type) ?? 0
            const some = chosen.get(type) ?? 0
            const text = `${some}/${all}`
            if (count.textContent === text) continue
            count.textContent = text
            button.hidden = all === 0
            button.setAttribute('aria-pressed', String(some > 0))
        }
    }
}

function countTypes(units: readonly Unit[]): Map<UnitType, number> {
    const counts = new Map<UnitType, number>()
    for (const unit of units) counts.set(unit.getUnitType(), (counts.get(unit.getUnitType()) ?? 0) + 1)
    return counts
}
