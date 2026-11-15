import * as Phaser from 'phaser'
import { ResourceStore, Resources } from '../economy/ResourceStore'

export class GameHUD {
    private readonly root: Phaser.GameObjects.Container
    private readonly woodText: Phaser.GameObjects.Text
    private readonly goldText: Phaser.GameObjects.Text
    private readonly meatText: Phaser.GameObjects.Text
    private readonly populationText: Phaser.GameObjects.Text

    constructor(
        private readonly scene: Phaser.Scene,
        private readonly resourceStore: ResourceStore,
        private readonly getPopulation: () => number,
        private readonly getPopulationLimit: () => number
    ) {
        this.root = scene.add.container(24, 24).setDepth(1100).setScrollFactor(0)
        const background = scene.add.nineslice(
            300, 38, 'ui-wood-table', undefined,
            600, 76, 96, 96, 96, 96
        ).setOrigin(0.5).setInteractive()
        background.on('pointerdown', (_pointer: Phaser.Input.Pointer, _localX: number, _localY: number, event: Phaser.Types.Input.EventData) => {
            event.stopPropagation()
        })
        this.root.add(background)
        this.root.add(this.text(26, 14, 'TÀI NGUYÊN', 17, '#2e170e'))

        this.woodText = this.resourceValue(122, 'ui-icon-wood')
        this.goldText = this.resourceValue(260, 'ui-icon-gold')
        this.meatText = this.resourceValue(398, 'ui-icon-meat')
        this.populationText = this.text(500, 26, '', 17, '#ffffff').setStroke('#32190d', 4)
        this.root.add([this.woodText, this.goldText, this.meatText, this.populationText])

        this.resourceStore.on('changed', this.refresh, this)
        this.refresh(this.resourceStore.getSnapshot())
    }

    refresh(resources: Resources = this.resourceStore.getSnapshot()): void {
        this.woodText.setText(`${resources.wood}`)
        this.goldText.setText(`${resources.gold}`)
        this.meatText.setText(`${resources.meat}`)
        this.populationText.setText(`Dân: ${this.getPopulation()}/${this.getPopulationLimit()}`)
    }

    private resourceValue(x: number, iconKey: string): Phaser.GameObjects.Text {
        const icon = this.scene.add.image(x - 26, 38, iconKey).setDisplaySize(30, 30)
        this.root.add(icon)
        return this.text(x, 25, '0', 21, '#ffffff').setFontStyle('bold').setStroke('#27160d', 5).setShadow(0, 2, '#000000', 3, true, true)
    }

    private text(x: number, y: number, value: string, size: number, color: string): Phaser.GameObjects.Text {
        return this.scene.add.text(x, y, value, {
            fontFamily: 'Arial',
            fontSize: `${size}px`,
            color,
            fontStyle: 'bold',
            stroke: '#27160d',
            strokeThickness: 3,
            shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 3, fill: true }
        })
    }
}
