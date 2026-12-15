import type { Scene } from 'phaser'
import { Entity } from '../entities/Entity'
import { Unit } from '../entities/units/Unit'
import { Monk } from '../entities/units/soldiers/Monk'
import { Pawn } from '../entities/units/soldiers/Pawn'
import { UNIT_COLOR } from '../types/units'
import { commandIcons, spriteIcon } from './assets'

export type TargetCommand = 'move' | 'attack' | 'heal'

const names: Record<string, string> = {
    archer: 'Cung thủ', lancer: 'Lính giáo', monk: 'Tu sĩ', pawn: 'Dân làng', warrior: 'Bộ binh',
    archery: 'Xưởng cung', barracks: 'Doanh trại', monastery: 'Tu viện', castle: 'Lâu đài',
    house1: 'Nhà dân', house2: 'Nhà dân lớn', house3: 'Nhà dân kiên cố', tower: 'Tháp canh',
    cave: 'Hang quái', bear: 'Gấu', lizard: 'Thằn lằn', snake: 'Rắn', spider: 'Nhện',
    turtle: 'Rùa', tree: 'Cây', sheep: 'Cừu', gold: 'Đá vàng',
    panda: 'Gấu trúc', skull: 'Bộ xương', thief: 'Kẻ trộm', minotaur: 'Nhân ngưu',
    gnoll: 'Gnoll', gnome: 'Gnome'
}
const factionPrefixes = new Set(UNIT_COLOR.map(color => color.toLowerCase()))

const commands = [
    { id: 'move', title: 'Di chuyển', key: 'M' },
    { id: 'attack', title: 'Tấn công', key: 'A' },
    { id: 'heal', title: 'Hồi máu', key: 'H' }
] as const

const instructions: Record<TargetCommand, string> = {
    move: 'Bấm vào trận địa để chọn điểm đến.',
    attack: 'Bấm vào mục tiêu địch.',
    heal: 'Bấm vào đồng minh bị thương.'
}

export class CommandDeck {
    readonly actions = document.createElement('div')
    private readonly root = document.createElement('section')
    private readonly info = document.createElement('div')
    private readonly title = document.createElement('h2')
    private readonly portrait = document.createElement('div')
    private readonly roster = document.createElement('div')
    private readonly hp = document.createElement('progress')
    private readonly hpLabel = document.createElement('span')
    private readonly hint = document.createElement('p')
    private readonly orderRow = document.createElement('div')
    private readonly close = document.createElement('button')
    private selected?: Entity
    private hasWorker = false
    private readonly orderButtons = new Map<TargetCommand, HTMLButtonElement>()

    constructor(
        private readonly scene: Scene,
        host: HTMLElement,
        onCommand: (command: TargetCommand) => void,
        onClear: () => void
    ) {
        this.root.className = 'command-deck'
        this.info.className = 'selection-panel wood-panel'
        this.title.className = 'selection-title'
        this.portrait.className = 'selection-portrait'
        this.roster.className = 'selection-roster'
        const health = document.createElement('div')
        health.className = 'selection-health'
        this.hp.setAttribute('aria-label', 'Máu')
        health.append(this.hpLabel, this.hp)
        this.close.type = 'button'
        this.close.className = 'game-button close-selection'
        this.close.title = 'Bỏ chọn (Esc)'
        this.close.setAttribute('aria-label', 'Bỏ chọn')
        const cross = document.createElement('img')
        cross.src = commandIcons.close
        cross.alt = ''
        this.close.append(cross)
        this.close.addEventListener('click', onClear)

        this.actions.className = 'command-actions parchment'
        this.hint.className = 'selection-hint command-hint'
        this.hint.setAttribute('role', 'status')
        this.orderRow.className = 'order-row'
        for (const { id, title, key } of commands) {
            const button = document.createElement('button')
            button.type = 'button'
            button.className = 'game-button order-button'
            button.setAttribute('aria-keyshortcuts', key)
            const image = document.createElement('img')
            image.src = commandIcons[id]
            image.alt = ''
            const shortcut = document.createElement('kbd')
            shortcut.textContent = key
            button.append(image, title, shortcut)
            button.addEventListener('click', () => onCommand(id))
            this.orderButtons.set(id, button)
            this.orderRow.append(button)
        }

        this.info.append(this.title, this.close, this.portrait, this.roster, health)
        this.actions.append(this.orderRow, this.hint)
        this.root.append(this.info, this.actions)
        host.append(this.root)
        this.setSelection()
    }

    setSelection(entity?: Entity, units: readonly Unit[] = []): void {
        this.selected = entity
        this.portrait.replaceChildren()
        this.roster.replaceChildren()
        this.close.hidden = !entity && !units.length
        this.info.hidden = this.close.hidden
        this.root.classList.toggle('empty', this.info.hidden)
        this.portrait.hidden = !entity
        this.hp.parentElement!.hidden = !entity
        this.roster.hidden = units.length < 2
        this.orderRow.hidden = !units.length

        const hasMonk = units.some(unit => unit instanceof Monk)
        this.hasWorker = units.some(unit => unit instanceof Pawn)
        this.orderButtons.get('attack')!.hidden = units.every(unit => unit instanceof Monk || unit instanceof Pawn)
        this.orderButtons.get('heal')!.hidden = !hasMonk

        if (entity) {
            this.title.textContent = this.nameOf(entity)
            this.portrait.append(spriteIcon(this.scene, entity.texture.key, entity.frame.name))
            this.refreshHealth()
        } else if (units.length > 1) {
            this.title.textContent = `${units.length} đơn vị`
            const groups = new Map<string, { unit: Unit, count: number }>()
            for (const unit of units) {
                const name = this.nameOf(unit)
                const group = groups.get(name)
                if (group) group.count++
                else groups.set(name, { unit, count: 1 })
            }
            for (const [name, { unit, count }] of groups) {
                const item = document.createElement('div')
                item.append(spriteIcon(this.scene, unit.texture.key, unit.frame.name), `${name} ×${count}`)
                this.roster.append(item)
            }
        }
        this.setCommand(undefined, Boolean(units.length), Boolean(entity))
    }

    setCommand(command: TargetCommand | undefined, hasUnits: boolean, hasEntity: boolean): void {
        for (const [id, button] of this.orderButtons) {
            button.setAttribute('aria-pressed', String(id === command))
        }
        this.hint.textContent = command ? instructions[command]
            : hasUnits ? this.hasWorker ? 'Chuột phải lên cây, cừu hoặc đá vàng để thu hoạch.' : 'Chuột phải để ra lệnh nhanh.'
            : hasEntity ? '' : 'Bấm để chọn · Kéo chuột để chọn nhiều đơn vị'
        this.hint.hidden = !this.hint.textContent
    }

    refreshHealth(): void {
        if (!this.selected?.active) return
        const hp = Math.ceil(this.selected.getCurrentHp())
        const max = this.selected.getMaxHp()
        if (this.hp.value === hp && this.hp.max === max && this.hpLabel.textContent) return
        this.hp.max = max
        this.hp.value = hp
        this.hpLabel.textContent = `HP ${hp}/${max}`
    }

    private nameOf(entity: Entity): string {
        const [prefix, type] = entity.texture.key.split('-', 2)
        return names[factionPrefixes.has(prefix) ? type : prefix] ?? 'Đối tượng'
    }
}
