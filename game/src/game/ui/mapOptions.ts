import { getMapNames, getMapSize, MAP_STYLES } from '../configs/maps'

/** The map the menu offers first, and the one a new room starts on. */
export const DEFAULT_MAP = 'ngaunhien3'

/** "Đất liền 3 · 144×144" for ngaunhien3. */
export function mapLabel(name: string): string {
    const size = getMapSize(name)
    const style = MAP_STYLES.find(entry => name.startsWith(entry.prefix))
    if (!style) return name
    const number = name.slice(style.prefix.length).replace(/_\d+$/, '')
    return `${style.label} ${number} · ${size}×${size}`
}

/** Fills a select with every map, the large ones first, grouped by size. */
export function fillMapSelect(select: HTMLSelectElement) {
    for (const size of [400, 144] as const) {
        const group = document.createElement('optgroup')
        group.label = size === 400 ? `Bản đồ lớn ${size}×${size}` : `Bản đồ nhỏ ${size}×${size}`
        for (const name of getMapNames(size)) {
            const option = document.createElement('option')
            option.value = name
            option.textContent = mapLabel(name)
            group.append(option)
        }
        select.append(group)
    }
}
