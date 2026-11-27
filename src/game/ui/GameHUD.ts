import { ResourceStore, Resources } from '../economy/ResourceStore'
import { resourceEntries } from './assets'

export class GameHUD {
    private readonly root = document.createElement('section')
    private readonly population = document.createElement('strong')
    private readonly values = resourceEntries.map(() => document.createElement('strong'))

    constructor(
        host: HTMLElement,
        private readonly resourceStore: ResourceStore,
        factionName: string,
        private readonly getPopulation: () => number,
        private readonly getPopulationLimit: () => number
    ) {
        this.root.className = 'resource-hud wood-panel'
        this.root.setAttribute('aria-label', `Tài nguyên phe ${factionName}`)
        resourceEntries.forEach(({ name, icon }, index) => {
            const cell = document.createElement('div')
            const image = document.createElement('img')
            image.src = icon
            image.alt = ''
            const label = document.createElement('span')
            label.textContent = name
            cell.append(image, label, this.values[index])
            this.root.append(cell)
        })
        const cell = document.createElement('div')
        const label = document.createElement('span')
        label.textContent = `Dân · ${factionName}`
        cell.append(label, this.population)
        this.root.append(cell)
        host.append(this.root)

        this.resourceStore.on('changed', this.refresh, this)
        this.refresh()
    }

    refresh(resources: Resources = this.resourceStore.getSnapshot()): void {
        resourceEntries.forEach(({ key }, index) => {
            this.values[index].textContent = String(resources[key])
        })
        this.population.textContent = `${this.getPopulation()}/${this.getPopulationLimit()}`
    }

    destroy(): void {
        this.resourceStore.off('changed', this.refresh, this)
        this.root.remove()
    }
}
