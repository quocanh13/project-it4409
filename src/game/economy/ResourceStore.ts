import * as Phaser from 'phaser'

export type ResourceType = 'wood' | 'gold' | 'meat'

export interface Resources {
    wood: number
    gold: number
    meat: number
}

export type ResourceCost = Partial<Resources>

export class ResourceStore extends Phaser.Events.EventEmitter {
    private resources: Resources

    constructor(initial: Resources) {
        super()
        this.resources = { ...initial }
    }

    getSnapshot(): Resources {
        return { ...this.resources }
    }

    canAfford(cost: ResourceCost): boolean {
        return (Object.entries(cost) as [ResourceType, number][]).every(
            ([resource, amount]) => this.resources[resource] >= amount
        )
    }

    spend(cost: ResourceCost): boolean {
        if (!this.canAfford(cost)) return false

        for (const [resource, amount] of Object.entries(cost) as [ResourceType, number][]) {
            this.resources[resource] -= amount
        }
        this.emit('changed', this.getSnapshot())
        return true
    }
}
