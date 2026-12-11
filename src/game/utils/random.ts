function hash(value: string): number {
    let result = 2166136261
    for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619)
    return result >>> 0
}

/** The same seed and key always produce the same gameplay choice on every client. */
export function deterministicInt(min: number, max: number, key: string): number {
    const low = Math.ceil(min)
    const high = Math.floor(max)
    if (high <= low) return low
    const seed = new URLSearchParams(window.location.search).get('seed') ?? 'solo'
    return low + hash(`${seed}:${key}`) % (high - low + 1)
}

let sequence = 0
export function randomInt(min: number, max: number): number {
    return deterministicInt(min, max, `sequence:${sequence++}`)
}

export function selectRandomSubset<T>(items: readonly T[], maxCount: number): T[] {
    if(maxCount <= 0) return []
    if(items.length <= maxCount) return items.slice()

    return items.slice().sort((a, b) => {
        const aa = a as { networkId?: number }
        const bb = b as { networkId?: number }
        return (aa.networkId ?? 0) - (bb.networkId ?? 0)
    }).slice(0, maxCount)
}
