/**
 * What makes the game play the same on every computer of an online match (see OnlineGame): every player's
 * page runs the whole match itself, from the same seed and the same commands, so the code of the game must
 * give the same results everywhere. Three things in it would not:
 *
 * - Math.random. While the match runs (inside `simulate`) it draws from a generator seeded by the server;
 *   elsewhere (clouds, foam, the menus) from the browser's own, so those do not change the match.
 * - setTimeout. The units' states use it to wait; inside `simulate` it waits for the match's own time
 *   (`runTimers`), not the computer's clock, which every page has at another moment.
 * - Math.sin, cos, atan, atan2, hypot and pow. Browsers compute them each in their own way, which can differ in
 *   the last bit; here they are made of +, -, *, / and sqrt, which give the same result everywhere.
 *
 * Nothing changes offline: `install` is only called for an online match.
 */

const nativeRandom = Math.random.bind(Math)
const nativeSetTimeout = window.setTimeout.bind(window)
const nativeClearTimeout = window.clearTimeout.bind(window)
const nativePow = Math.pow

let depth = 0
let seeded: () => number = nativeRandom
/** Time (ms) of the match, set by the page that plays it. */
let now = 0

interface Timer { id: number, due: number, order: number, run: () => void }
let timers: Timer[] = []
let nextTimer = 1
/** The match's timers have ids from here up: the browser's are far below. */
const TIMER_IDS = 1_000_000_000

/** True while the match runs: what happens now must be the same on every page. */
export function inSimulation(): boolean {
    return depth > 0
}

/** Runs `run` as part of the match (see the top of this file). */
export function simulate<T>(run: () => T): T {
    depth++
    try { return run() } finally { depth-- }
}

/** Runs `run` outside of the match: drawing, the camera, the menus. */
export function outsideSimulation<T>(run: () => T): T {
    const saved = depth
    depth = 0
    try { return run() } finally { depth = saved }
}

/** sfc32: small, fast, and the same in every browser (only 32-bit integer operations). */
function sfc32(seed: number): () => number {
    let a = 0x9e3779b9, b = 0x243f6a88, c = 0xb7e15162, d = seed | 0
    const next = () => {
        a |= 0; b |= 0; c |= 0; d |= 0
        const t = (((a + b) | 0) + d) | 0
        d = (d + 1) | 0
        a = b ^ (b >>> 9)
        b = (c + (c << 3)) | 0
        c = (c << 21) | (c >>> 11)
        c = (c + t) | 0
        return (t >>> 0) / 4294967296
    }
    for (let i = 0; i < 15; i++) next()
    return next
}

/** The time of the match, which the match's timers wait for. */
export function setSimulationTime(time: number) {
    now = time
}

/** Runs the match's timers that are due, in the order they would run in a browser. */
export function runTimers() {
    for (;;) {
        let first = -1
        for (let i = 0; i < timers.length; i++) {
            const timer = timers[i]
            if (timer.due > now) continue
            if (first < 0 || timer.due < timers[first].due || (timer.due === timers[first].due && timer.order < timers[first].order)) first = i
        }
        if (first < 0) return
        const [timer] = timers.splice(first, 1)
        timer.run()
    }
}

/** Every timer and random number of the match from now on comes from `seed`. */
export function install(seed: number, wrapTimer: (run: () => void) => () => void) {
    seeded = sfc32(seed)
    timers = []
    nextTimer = 1
    Math.random = () => (depth > 0 ? seeded() : nativeRandom())
    window.setTimeout = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
        if (depth === 0 || typeof handler !== "function") return nativeSetTimeout(handler, timeout, ...args)
        const id = TIMER_IDS + nextTimer++
        const run = wrapTimer(() => (handler as (...a: unknown[]) => void)(...args))
        timers.push({ id, due: now + Math.max(0, Number(timeout) || 0), order: id, run })
        return id
    }) as typeof window.setTimeout
    window.clearTimeout = ((id?: number) => {
        if (id !== undefined && id >= TIMER_IDS) timers = timers.filter(timer => timer.id !== id)
        else nativeClearTimeout(id)
    }) as typeof window.clearTimeout
    installMath()
}

/** A number that says what the timers waiting are, to compare pages. */
export function timersDigest(): string {
    return `${timers.length}:${timers.reduce((sum, timer) => sum + timer.due, 0)}`
}

// ---------------------------------------------------------------- the same math everywhere
const HALF_PI = 1.5707963267948966
const PI = 3.141592653589793
/** π/2 in three parts (from fdlibm), to take multiples of it off an angle without losing digits. */
const PIO2_1 = 1.57079632673412561417e+00
const PIO2_2 = 6.07710050630396597660e-11
const PIO2_3 = 2.02226624871116645580e-21
const factorial = (n: number) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f }
const SIN = [3, 5, 7, 9, 11, 13, 15, 17, 19].map(n => (n % 4 === 3 ? -1 : 1) / factorial(n))
const COS = [2, 4, 6, 8, 10, 12, 14, 16, 18].map(n => (n % 4 === 2 ? -1 : 1) / factorial(n))
const ATAN = Array.from({ length: 13 }, (_, i) => (i % 2 === 0 ? -1 : 1) / (2 * i + 3))

/** sin and cos of r, |r| <= π/4. */
function sinKernel(r: number) {
    const z = r * r
    let sum = 0
    for (let i = SIN.length - 1; i >= 0; i--) sum = sum * z + SIN[i]
    return r + r * z * sum
}
function cosKernel(r: number) {
    const z = r * r
    let sum = 0
    for (let i = COS.length - 1; i >= 0; i--) sum = sum * z + COS[i]
    return 1 + z * sum
}

function sinCos(x: number, cos: boolean): number {
    if (!Number.isFinite(x)) return NaN
    if (!cos && x === 0) return x
    const n = Math.round(x / HALF_PI)
    const r = ((x - n * PIO2_1) - n * PIO2_2) - n * PIO2_3
    const quadrant = (((n % 4) + 4) % 4 + (cos ? 1 : 0)) % 4
    switch (quadrant) {
        case 0: return sinKernel(r)
        case 1: return cosKernel(r)
        case 2: return -sinKernel(r)
        default: return -cosKernel(r)
    }
}

/** atan of 0 <= a <= 1: halving the angle twice leaves |a| <= tan(π/16), where the series is short. */
function atanKernel(a: number) {
    for (let i = 0; i < 2; i++) a = a / (1 + Math.sqrt(1 + a * a))
    const z = a * a
    let sum = 0
    for (let i = ATAN.length - 1; i >= 0; i--) sum = sum * z + ATAN[i]
    return 4 * (a + a * z * sum)
}

function atan(x: number): number {
    if (Number.isNaN(x)) return NaN
    if (x === 0) return x
    const a = Math.abs(x)
    const result = a === Infinity ? HALF_PI : a > 1 ? HALF_PI - atanKernel(1 / a) : atanKernel(a)
    return x < 0 ? -result : result
}

function atan2(y: number, x: number): number {
    if (Number.isNaN(x) || Number.isNaN(y)) return NaN
    const negativeY = y < 0 || Object.is(y, -0)
    const sign = negativeY ? -1 : 1
    if (y === 0) {
        const negativeX = x < 0 || Object.is(x, -0)
        return negativeX ? sign * PI : y
    }
    if (x === 0) return sign * HALF_PI
    if (Math.abs(y) === Infinity) {
        if (x === Infinity) return sign * PI / 4
        if (x === -Infinity) return sign * 3 * PI / 4
        return sign * HALF_PI
    }
    if (x === Infinity) return negativeY ? -0 : 0
    if (x === -Infinity) return sign * PI
    const angle = atan(y / x)
    if (x > 0) return angle
    return negativeY ? angle - PI : angle + PI
}

function hypot(...values: number[]): number {
    let sum = 0, nan = false
    for (const value of values) {
        const v = Number(value)
        if (Math.abs(v) === Infinity) return Infinity
        if (Number.isNaN(v)) nan = true
        sum += v * v
    }
    return nan ? NaN : Math.sqrt(sum)
}

/** Whole powers by multiplying; the others (which the match does not use) by the browser. */
function pow(base: number, exponent: number): number {
    if (!Number.isInteger(exponent) || Math.abs(exponent) > 1024 || !Number.isFinite(base)) return nativePow(base, exponent)
    let result = 1, b = base, e = Math.abs(exponent)
    while (e > 0) {
        if (e & 1) result *= b
        b *= b
        e = Math.floor(e / 2)
    }
    return exponent < 0 ? 1 / result : result
}

function installMath() {
    Math.sin = (x: number) => sinCos(+x, false)
    Math.cos = (x: number) => sinCos(+x, true)
    Math.atan = (x: number) => atan(+x)
    Math.atan2 = (y: number, x: number) => atan2(+y, +x)
    Math.hypot = hypot
    Math.pow = (base: number, exponent: number) => pow(+base, +exponent)
}
