export function calculateAlphaByVelocity(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    g: number,
    v0: number
): number[] {
    const dx = x1 - x0;
    const dy = y1 - y0;

    if (dx <= 0 || g <= 0 || v0 <= 0) return [];
    
    const D = Math.pow(dx, 2) - (Math.pow(g, 2) * Math.pow(dx, 4)) / Math.pow(v0, 4) + (2 * g * Math.pow(dx, 2) * dy) / Math.pow(v0, 2);

    if (D < 0) return []; 

    const sqrtD = Math.sqrt(D);
    const denominator = g * Math.pow(dx, 2);

    const tanAlpha1 = (Math.pow(v0, 2) * (dx + sqrtD)) / denominator;

    const tanAlpha2 = (Math.pow(v0, 2) * (dx - sqrtD)) / denominator;

    return [tanAlpha1, tanAlpha2]
        .filter(tanAlpha => tanAlpha > 0)
        .map(tanAlpha => Math.atan(tanAlpha));
}

export function calculateAlphaByTime(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    g: number,
    t: number
) {
    if (t <= 0 || g < 0) return null;

    const dx = x1 - x0;
    const dy = y1 - y0;

    const vx = dx / t;
    const vy = (dy - 0.5 * g * Math.pow(t, 2)) / t;

    const alpha = Math.atan2(vy, vx);

    const v = Math.sqrt(Math.pow(vx, 2) + Math.pow(vy, 2));

    return { alpha, v };
}

export function calculateVxVyByDistanceAndV0(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    v: number
) {
    const dx = x1 - x0
    const dy = y1 - y0
    const d = Math.hypot(dx, dy)

    if (d === 0) return { vx: 0, vy: 0 }

    return {
        vx: dx / d * v,
        vy: dy / d * v
    }
}