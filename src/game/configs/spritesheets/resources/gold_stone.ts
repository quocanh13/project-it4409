import { SCALE } from "../../../constants/game"
import { SpritesheetConfig } from "../../../types/configs"

export const GOLD_STONE_SIZE = [
    {
        size: {width: 35, height: 35},
        scale: 1*SCALE
    },
    {
        size: {width: 38, height: 38},
        scale: 1.5*SCALE
    },
    {
        size: {width: 58, height: 32},
        scale: 2*SCALE
    },
    {
        size: {width: 58, height: 32},
        scale: 2.5*SCALE
    },
    {
        size: {width: 74, height: 80},
        scale: 3*SCALE
    },
    {
        size: {width: 92, height: 81},
        scale: 3.5*SCALE
    }
]

function getSpritesheets(){
    const spritesheets: SpritesheetConfig[] = []
    for(let i = 0; i < 6; i++){
        spritesheets.push({
            key: `gold-stone-${i + 1}`,
            path: `/assets/terrain/resources/gold/gold stones/gold_stone_${i + 1}_highlight.png`,
            spriteSize: {
                frameHeight: 128,
                frameWidth: 128
            },
            ...GOLD_STONE_SIZE[i]
        })
    }
    return spritesheets
}

export const GOLD_STONE_SPRITESHEETS = getSpritesheets()