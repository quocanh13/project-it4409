import * as Phaser from 'phaser'
import { getProductionUnits, ProductionUnitConfig, ProductionUnitType } from '../configs/production'
import { ResourceCost, ResourceStore, Resources } from '../economy/ResourceStore'
import { Building } from '../entities/buildings/Building'

export interface ProductionQueueItem {
    unit: ProductionUnitConfig
    progress: number
}

const PANEL_WIDTH = 360
const PANEL_HEIGHT = 420
const DEFAULT_PANEL_SCALE = 0.82

export class BuildingPanel {
    private readonly root: Phaser.GameObjects.Container
    private readonly resourcesText: Phaser.GameObjects.Text
    private readonly statusText: Phaser.GameObjects.Text
    private readonly content: Phaser.GameObjects.Container
    private selectedBuilding?: Building

    constructor(
        private readonly scene: Phaser.Scene,
        private readonly resourceStore: ResourceStore,
        private readonly onProduce: (building: Building, unitType: ProductionUnitType) => boolean,
        private readonly getQueue: (building: Building) => ProductionQueueItem[],
        private readonly onClose: () => void
    ) {
        this.root = scene.add.container(0, 0).setDepth(1000).setScrollFactor(0)

        const background = scene.add.nineslice(
            0, 0, 'ui-carved-panel', undefined,
            PANEL_WIDTH, PANEL_HEIGHT, 64, 64, 64, 64
        ).setOrigin(0.5).setInteractive()
        background.on('pointerdown', (_pointer: Phaser.Input.Pointer, _localX: number, _localY: number, event: Phaser.Types.Input.EventData) => {
            event.stopPropagation()
        })
        this.root.add(background)

        const closeX = PANEL_WIDTH / 2 - 30
        const closeY = -PANEL_HEIGHT / 2 + 38
        const closeButton = scene.add.nineslice(
            closeX, closeY, 'ui-button-red', undefined,
            38, 38, 12, 12, 12, 12
        ).setOrigin(0.5).setInteractive({ useHandCursor: true })
        const closeText = this.text(closeX, closeY - 6, '×', 21, '#ffffff').setOrigin(0.5)
        closeButton.on('pointerdown', (_pointer: Phaser.Input.Pointer, _localX: number, _localY: number, event: Phaser.Types.Input.EventData) => {
            event.stopPropagation()
            closeButton.setTexture('ui-button-red-pressed')
            this.onClose()
        })
        closeButton.on('pointerover', () => closeButton.setTexture('ui-button-red-pressed'))
        closeButton.on('pointerout', () => closeButton.setTexture('ui-button-red'))
        this.root.add([closeButton, closeText])

        const titleRibbon = scene.add.nineslice(
            -PANEL_WIDTH / 2 + 18, -PANEL_HEIGHT / 2 + 30,
            'ui-ribbon-blue', undefined, 240, 34, 26, 26, 17, 17
        ).setOrigin(0, 0.5)
        this.root.add(titleRibbon)
        this.root.add(this.text(-PANEL_WIDTH / 2 + 32, -PANEL_HEIGHT / 2 + 20, 'THÔNG TIN NHÀ', 15, '#ffffff'))

        this.resourcesText = this.text(-PANEL_WIDTH / 2 + 24, -PANEL_HEIGHT / 2 + 58, '', 12, '#5b2b13')
        this.statusText = this.text(-PANEL_WIDTH / 2 + 24, PANEL_HEIGHT / 2 - 25, '', 12, '#7b1d1d')
        const statusPaper = scene.add.nineslice(
            0, PANEL_HEIGHT / 2 - 24, 'ui-paper', undefined,
            310, 32, 28, 28, 28, 28
        ).setOrigin(0.5).setAlpha(0.6)
        this.root.add([statusPaper, this.resourcesText, this.statusText])

        this.content = scene.add.container(0, 0)
        this.root.add(this.content)
        this.resourceStore.on('changed', this.refreshResources, this)
        this.refreshResources(this.resourceStore.getSnapshot())
        this.scene.scale.on('resize', this.handleResize, this)
        this.root.setVisible(false)
    }

    setBuilding(building: Building): void {
        this.selectedBuilding = building
        this.statusText.setText('')
        this.content.removeAll(true)
        this.positionNearBuilding(building)
        this.root.setVisible(true)

        const color = building.getColor() ?? 'BLUE'
        const buildingImage = this.scene.add.sprite(-126, -142, building.texture.key, 0).setDisplaySize(70, 70)
        this.content.add(buildingImage)

        const buildingName = this.getBuildingName(building)
        this.content.add(this.text(-72, -168, buildingName, 20, '#2e170e'))
        this.content.add(this.text(-72, -143, `Phe: ${color}`, 12, '#5b2b13'))
        this.content.add(this.text(-72, -122, `HP: ${building.getMaxHp()}`, 12, '#5b2b13'))
        this.content.add(this.scene.add.image(-170, -82, 'ui-icon-info').setDisplaySize(16, 16))
        this.content.add(this.text(-158, -88, this.getBuildingRole(building), 12, '#5b2b13'))

        const units = getProductionUnits(building.constructor.name)
        if (units.length > 0) {
            this.content.add(this.scene.add.image(-170, -58, 'ui-icon-gear').setDisplaySize(14, 14))
            this.content.add(this.text(-170, -58, 'ĐƠN VỊ', 14, '#2e170e'))
            units.forEach((unit, index) => this.addUnitCard(unit, index, units.length, color))
            this.addQueue(92, building, color)
        } else {
            this.content.add(this.text(-170, -42, 'CHỨC NĂNG', 14, '#2e170e'))
            this.content.add(this.text(-170, -10, this.getBuildingRole(building), 12, '#5b2b13'))
            this.content.add(this.text(-170, 28, 'Các nâng cấp sẽ được mở rộng sau.', 12, '#5b2b13'))
        }
    }

    refresh(): void {
        if (this.selectedBuilding?.active) this.setBuilding(this.selectedBuilding)
    }

    update(): void {
        if (this.selectedBuilding?.active && this.root.visible) this.positionNearBuilding(this.selectedBuilding)
    }

    clear(): void {
        this.selectedBuilding = undefined
        this.content.removeAll(true)
        this.root.setVisible(false)
    }

    private handleResize = () => {
        if (this.selectedBuilding?.active) this.positionNearBuilding(this.selectedBuilding)
    }

    private positionNearBuilding(building: Building): void {
        const camera = this.scene.cameras.main
        const zoom = camera.zoom || 1
        const view = camera.worldView
        const worldX = building.x
        const worldY = building.y
        const screenX = (worldX - view.x) * zoom
        const screenY = (worldY - view.y) * zoom
        const halfBuildingWidth = building.displayWidth * zoom / 2
        const panelScale = Math.min(
            DEFAULT_PANEL_SCALE,
            (this.scene.scale.width - 16) / PANEL_WIDTH,
            (this.scene.scale.height - 16) / PANEL_HEIGHT
        )
        const panelWidth = PANEL_WIDTH * panelScale
        const panelHeight = PANEL_HEIGHT * panelScale
        const gap = 12

        this.root.setScale(panelScale)
        let x = screenX + halfBuildingWidth + gap + panelWidth / 2
        if (x + panelWidth / 2 > this.scene.scale.width - 8) {
            x = screenX - halfBuildingWidth - gap - panelWidth / 2
        }
        x = Phaser.Math.Clamp(x, panelWidth / 2 + 8, this.scene.scale.width - panelWidth / 2 - 8)

        let y = screenY
        y = Phaser.Math.Clamp(y, panelHeight / 2 + 8, this.scene.scale.height - panelHeight / 2 - 8)
        this.root.setPosition(x, y)
    }

    private addUnitCard(unit: ProductionUnitConfig, index: number, total: number, color: Parameters<ProductionUnitConfig['getTextureKey']>[0]): void {
        const x = total > 1 ? (index === 0 ? -91 : 91) : 0
        const y = 12
        const card = this.scene.add.nineslice(
            x, y, 'ui-banner-slots', undefined, 168, 112, 32, 32, 32, 32
        ).setOrigin(0.5).setAlpha(0.92)
        this.content.add(card)

        const portrait = this.scene.add.sprite(x - 54, y - 12, unit.getTextureKey(color), 0).setDisplaySize(42, 42)
        this.content.add(portrait)
        this.content.add(this.text(x - 30, y - 44, unit.name, 14, '#2e170e'))
        this.content.add(this.text(x - 30, y - 25, unit.description, 10, '#5b2b13'))
        this.content.add(this.scene.add.image(x - 75, y + 19, 'ui-icon-shield').setDisplaySize(14, 14))
        this.content.add(this.scene.add.image(x - 55, y + 19, 'ui-icon-sword').setDisplaySize(14, 14))
        this.content.add(this.text(x - 38, y + 13, `${unit.maxHp} | ${unit.damage}`, 10, '#5b2b13'))
        this.addCostIcons(unit.cost, x - 72, y + 38)

        const canAfford = this.resourceStore.canAfford(unit.cost)
        const button = this.scene.add.nineslice(
            x + 43, y + 42,
            canAfford ? 'ui-button-blue' : 'ui-button-disabled', undefined,
            70, 28, 13, 13, 13, 13
        ).setOrigin(0.5).setInteractive({ useHandCursor: true })
        const buttonText = this.text(x + 43, y + 36, canAfford ? 'SINH' : 'THIẾU', 11, '#ffffff').setOrigin(0.5)
        this.content.add([button, buttonText])

        button.on('pointerover', () => {
            if (canAfford) button.setTexture('ui-button-blue-hover')
            this.statusText.setText(`${unit.name}: ${unit.duration}s huấn luyện`)
        })
        button.on('pointerout', () => {
            if (canAfford) button.setTexture('ui-button-blue')
            this.statusText.setText('')
        })
        button.on('pointerdown', (_pointer: Phaser.Input.Pointer, _localX: number, _localY: number, event: Phaser.Types.Input.EventData) => {
            event.stopPropagation()
            if (canAfford) {
                button.setTexture('ui-button-blue-pressed')
                if (!this.selectedBuilding) return
                const success = this.onProduce(this.selectedBuilding, unit.type)
                if (success) this.setBuilding(this.selectedBuilding)
                else this.statusText.setText('Hàng đợi đã đầy hoặc không đủ tài nguyên.')
            } else {
                this.statusText.setText('Không đủ tài nguyên để huấn luyện đơn vị này.')
            }
        })
    }

    private addQueue(y: number, building: Building, color: Parameters<ProductionUnitConfig['getTextureKey']>[0]): void {
        const queue = this.getQueue(building)
        this.content.add(this.scene.add.nineslice(-82, y, 'ui-ribbon-yellow', undefined, 170, 24, 16, 16, 12, 12).setOrigin(0.5))
        this.content.add(this.text(-170, y, `HÀNG ĐỢI ${queue.length}/3`, 13, '#2e170e'))
        if (queue.length === 0) {
            this.content.add(this.text(-170, y + 28, 'Chưa có đơn vị nào.', 11, '#5b2b13'))
            return
        }

        this.content.add(this.scene.add.nineslice(0, y + 62, 'ui-wood-table-slots', undefined, 300, 106, 30, 30, 30, 30).setOrigin(0.5).setAlpha(0.72))

        queue.forEach((item, index) => {
            const rowY = y + 28 + index * 30
            this.content.add(this.scene.add.sprite(-156, rowY, item.unit.getTextureKey(color), 0).setDisplaySize(24, 24))
            this.content.add(this.text(-140, rowY - 8, item.unit.name, 11, '#2e170e'))
            const base = this.scene.add.image(-30, rowY, 'ui-bigbar-base').setDisplaySize(100, 16).setOrigin(0, 0.5)
            const fill = this.scene.add.image(-30, rowY, 'ui-bigbar-fill').setDisplaySize(Math.max(2, 100 * item.progress), 16).setOrigin(0, 0.5)
            this.content.add([base, fill])
            this.content.add(this.text(80, rowY - 8, `${Math.ceil(item.unit.duration * (1 - item.progress))}s`, 11, '#5b2b13'))
        })
    }

    private addCostIcons(cost: ResourceCost, x: number, y: number): void {
        const entries: [keyof Resources, string][] = [
            ['wood', 'ui-icon-wood'],
            ['gold', 'ui-icon-gold'],
            ['meat', 'ui-icon-meat']
        ]
        let offset = 0
        for (const [resource, iconKey] of entries) {
            const amount = cost[resource]
            if (!amount) continue
            this.content.add(this.scene.add.image(x + offset, y, iconKey).setDisplaySize(18, 18))
            this.content.add(this.text(x + offset + 12, y - 8, `${amount}`, 12, '#5b2b13'))
            offset += 54
        }
    }

    private refreshResources(resources: Resources): void {
        this.resourcesText.setText(`Gỗ ${resources.wood}   Vàng ${resources.gold}   Thịt ${resources.meat}`)
    }

    private getBuildingName(building: Building): string {
        const names: Record<string, string> = {
            Archery: 'Xưởng cung',
            Barracks: 'Doanh trại',
            Castle: 'Lâu đài',
            House1: 'Nhà dân',
            House2: 'Nhà dân lớn',
            House3: 'Nhà dân kiên cố',
            Monastery: 'Tu viện',
            Tower: 'Tháp canh'
        }
        return names[building.constructor.name] ?? 'Công trình'
    }

    private getBuildingRole(building: Building): string {
        const roles: Record<string, string> = {
            Archery: 'Huấn luyện cung thủ đánh xa.',
            Castle: 'Trung tâm quyền lực và nâng cấp.',
            House1: 'Tăng sức chứa dân cư.',
            House2: 'Tăng sức chứa dân cư.',
            House3: 'Tăng sức chứa dân cư.',
            Monastery: 'Huấn luyện tu sĩ hỗ trợ hồi máu.',
            Tower: 'Phòng thủ và kiểm soát khu vực.'
        }
        return roles[building.constructor.name] ?? 'Thông tin công trình'
    }

    private text(x: number, y: number, value: string, size: number, color: string): Phaser.GameObjects.Text {
        return this.scene.add.text(x, y, value, {
            fontFamily: 'Arial',
            fontSize: `${size}px`,
            color,
            wordWrap: { width: 385 }
        })
    }
}
