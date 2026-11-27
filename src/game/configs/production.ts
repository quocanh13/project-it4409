import { ResourceCost } from '../economy/ResourceStore'
import { ARCHER_PROPERTIES, LANCER_PROPERTIES, MONK_PROPERTIES, WARRIOR_PROPERTIES } from './properties/units'
import { ARCHER_SPRITESHEETS } from './spritesheets/units/soldiers/archer'
import { LANCER_SPRITESHEETS } from './spritesheets/units/soldiers/lancer'
import { MONK_SPRITESHEETS } from './spritesheets/units/soldiers/monk'
import { WARRIOR_SPRITESHEETS } from './spritesheets/units/soldiers/warrior'
import { BuildingColor, BuildingType } from '../types/buildings'

export type ProductionUnitType = 'WARRIOR' | 'LANCER' | 'ARCHER' | 'MONK'

export interface ProductionUnitConfig {
    type: ProductionUnitType
    name: string
    description: string
    cost: ResourceCost
    duration: number
    maxHp: number
    damage: number
    range: number
    getTextureKey: (color: BuildingColor) => string
}

export const BARRACKS_UNITS: ProductionUnitConfig[] = [
    {
        type: 'WARRIOR',
        name: 'Bộ binh',
        description: 'Bộ binh cận chiến cân bằng.',
        cost: { wood: 30, gold: 20 },
        duration: 5,
        maxHp: WARRIOR_PROPERTIES.MAX_HP,
        damage: WARRIOR_PROPERTIES.DAMAGE,
        range: WARRIOR_PROPERTIES.ATTACK_RANGE,
        getTextureKey: (color) => WARRIOR_SPRITESHEETS[color].IDLE.key
    },
    {
        type: 'LANCER',
        name: 'Lính giáo',
        description: 'Cận chiến tầm đánh xa hơn.',
        cost: { wood: 40, gold: 35, meat: 10 },
        duration: 7,
        maxHp: LANCER_PROPERTIES.MAX_HP,
        damage: LANCER_PROPERTIES.DAMAGE,
        range: LANCER_PROPERTIES.ATTACK_RANGE,
        getTextureKey: (color) => LANCER_SPRITESHEETS[color].IDLE.key
    }
]

export const ARCHERY_UNITS: ProductionUnitConfig[] = [
    {
        type: 'ARCHER',
        name: 'Cung thủ',
        description: 'Đánh xa, phù hợp hỗ trợ tuyến trước.',
        cost: { wood: 35, gold: 30 },
        duration: 6,
        maxHp: ARCHER_PROPERTIES.MAX_HP,
        damage: ARCHER_PROPERTIES.DAMAGE,
        range: ARCHER_PROPERTIES.ATTACK_RANGE,
        getTextureKey: (color) => ARCHER_SPRITESHEETS[color].IDLE.key
    }
]

export const MONASTERY_UNITS: ProductionUnitConfig[] = [
    {
        type: 'MONK',
        name: 'Tu sĩ',
        description: 'Hỗ trợ hồi máu cho đồng minh.',
        cost: { gold: 45, meat: 20 },
        duration: 8,
        maxHp: MONK_PROPERTIES.MAX_HP,
        damage: MONK_PROPERTIES.DAMAGE,
        range: MONK_PROPERTIES.ATTACK_RANGE,
        getTextureKey: (color) => MONK_SPRITESHEETS[color].IDLE.key
    }
]

export const PRODUCTION_BY_BUILDING: Partial<Record<BuildingType, ProductionUnitConfig[]>> = {
    BARRACKS: BARRACKS_UNITS,
    ARCHERY: ARCHERY_UNITS,
    MONASTERY: MONASTERY_UNITS
}

export function getProductionUnits(buildingType?: BuildingType): ProductionUnitConfig[] {
    return buildingType ? PRODUCTION_BY_BUILDING[buildingType] ?? [] : []
}
