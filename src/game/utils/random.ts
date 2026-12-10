export function randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function selectRandomSubset<T>(items: readonly T[], maxCount: number): T[] {
    if(maxCount <= 0) return []
    if(items.length <= maxCount) return items.slice()

    const shuffled = items.slice()
    for(let i = shuffled.length - 1; i > 0; i--){
        const randomIndex = randomInt(0, i)
        ;[shuffled[i], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[i]]
    }
    return shuffled.slice(0, maxCount)
}