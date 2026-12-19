const BASE = import.meta.env.BASE_URL + 'assets/'
const TILE = 64
/** Frames a second of the scene's animations (the units' idle, the trees in the wind). */
const FPS = 8

const SOURCES = {
    grass: 'terrain/tileset/tilemap_color1.png',
    blueCastle: 'buildings/blue buildings/castle.png',
    redCastle: 'buildings/red buildings/castle.png',
    tree1: 'terrain/resources/wood/trees/tree1.png',
    tree2: 'terrain/resources/wood/trees/tree2.png',
    tree3: 'terrain/resources/wood/trees/tree3.png',
    bush: 'terrain/decorations/bushes/bushe1.png',
    bush2: 'terrain/decorations/bushes/bushe3.png',
    rock: 'terrain/decorations/rocks/rock2.png',
    rock2: 'terrain/decorations/rocks/rock3.png',
    blueWarrior: 'units/blue units/warrior/warrior_idle.png',
    blueArcher: 'units/blue units/archer/archer_idle.png',
    bluePawn: 'units/blue units/pawn/pawn_idle.png',
    redWarrior: 'units/red units/warrior/warrior_idle.png',
    redArcher: 'units/red units/archer/archer_idle.png',
    redPawn: 'units/red units/pawn/pawn_idle.png'
}
type Name = keyof typeof SOURCES
type Images = Record<Name, HTMLImageElement>
/** The width of one frame where the frames are not square; a sheet of square frames otherwise, or one image. */
const FRAME_WIDTH: Partial<Record<Name, number>> = { tree1: 192, tree2: 192, tree3: 192 }
const frameWidths = new WeakMap<HTMLImageElement, number>()

function load(): Promise<Images> {
    return Promise.all(Object.entries(SOURCES).map(([key, path]) => new Promise<[string, HTMLImageElement]>((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve([key, image])
        image.onerror = reject
        image.src = BASE + path
    }))).then(entries => {
        for (const [key, image] of entries) frameWidths.set(image,
            FRAME_WIDTH[key as Name] ?? (image.width >= image.height * 1.5 ? image.height : image.width))
        return Object.fromEntries(entries) as Images
    })
}

/** Something on the island, drawn from its feet (the lower ones in front): `size` wide, a frame of a sprite
 * sheet (a row of frames); `feet` is where in its frame the feet are (0 top, 1 bottom). */
interface Prop {
    image: HTMLImageElement, x: number, y: number, size: number, height: number, feet: number
    frame: number, frames: number, phase: number, flip: boolean
}
interface Box { left: number, top: number, right: number, bottom: number }
const overlaps = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

/** The same numbers every time: the scene does not change when it is drawn again. */
function random(seed: number) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

/**
 * The menu's background, from the game's own sprites: a grass island over the water, its shores wooded, the
 * blue and the red castle facing each other with a few of their soldiers, on both sides of `card`. Everything
 * grows with the window; it is laid out again when the window changes size.
 */
export function drawMenuScene(canvas: HTMLCanvasElement, card: HTMLElement) {
    let images: Images | undefined
    let ground: HTMLCanvasElement | undefined
    let props: Prop[] = []
    let frame = 0

    const layout = (images: Images) => {
        const width = window.innerWidth, height = window.innerHeight
        const ratio = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.round(width * ratio)
        canvas.height = Math.round(height * ratio)
        // The size of things: 1 on a 1280 by 800 window.
        const k = Math.min(1.75, Math.max(0.7, Math.min(width / 1280, height / 800)))
        const tile = Math.round(TILE * k)

        // The island: the grass block of the tileset (3 by 3 tiles: corners, edges, middle), drawn once.
        const cols = Math.max(4, Math.floor((width - tile * 0.8) / tile))
        const rows = Math.max(4, Math.floor((height - tile * 0.8) / tile))
        const left = Math.round((width - cols * tile) / 2), top = Math.round((height - rows * tile) / 2)
        const right = left + cols * tile, bottom = top + rows * tile
        ground = document.createElement('canvas')
        ground.width = canvas.width
        ground.height = canvas.height
        const g = ground.getContext('2d')!
        g.setTransform(ratio, 0, 0, ratio, 0, 0)
        g.imageSmoothingEnabled = false
        for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
            const sx = col === 0 ? 0 : col === cols - 1 ? 2 : 1
            const sy = row === 0 ? 0 : row === rows - 1 ? 2 : 1
            g.drawImage(images.grass, sx * TILE, sy * TILE, TILE, TILE, left + col * tile, top + row * tile, tile, tile)
        }

        const next = random(7)
        props = []
        const rect = card.getBoundingClientRect()
        const pad = 18 * k
        const keepOut: Box[] = [{ left: rect.left - pad, top: rect.top - pad, right: rect.right + pad, bottom: rect.bottom + pad }]
        /** Where a prop's sprite is drawn. */
        const box = (p: Prop): Box => ({ left: p.x - p.size / 2, right: p.x + p.size / 2, top: p.y - p.height * p.feet, bottom: p.y + p.height * (1 - p.feet) })
        const place = (image: HTMLImageElement, x: number, y: number, size: number, feet: number, options: { flip?: boolean, force?: boolean, solid?: boolean } = {}) => {
            const frame = frameWidths.get(image) ?? image.width
            const prop: Prop = {
                image, x, y, size, height: size * image.height / frame, feet, frame,
                frames: Math.max(1, Math.round(image.width / frame)), phase: Math.floor(next() * 8), flip: Boolean(options.flip)
            }
            // Only the solid part of a sprite counts (its frame has room around it).
            const b = box(prop), inset = size * 0.22
            const solid = { left: b.left + inset, right: b.right - inset, top: b.top + inset, bottom: b.bottom - inset * 0.6 }
            if (!options.force && keepOut.some(other => overlaps(solid, other))) return false
            if (solid.left < left || solid.right > right || b.bottom > bottom + 4 * k || b.top < top - 6 * k) return false
            props.push(prop)
            if (options.solid) keepOut.push(solid)
            return true
        }

        // The castles and their soldiers, half way between the card and the shore.
        const sideWidth = rect.left - left
        if (sideWidth > 190 * k * 0.8) {
            const castle = Math.min(330 * k, sideWidth - 50 * k)
            const feet = height / 2 + castle * 0.28
            for (const [colour, x, flip] of [['blue', left + sideWidth / 2, false], ['red', right - sideWidth / 2, true]] as const) {
                place(images[`${colour}Castle`], x, feet, castle, 0.92, { force: true, solid: true })
                const unit = castle * 0.58, dir = flip ? -1 : 1
                place(images[`${colour}Warrior`], x + dir * castle * 0.2, feet + castle * 0.24, unit, 0.68, { flip, force: true, solid: true })
                place(images[`${colour}Archer`], x - dir * castle * 0.12, feet + castle * 0.3, unit, 0.68, { flip, force: true, solid: true })
                place(images[`${colour}Pawn`], x - dir * castle * 0.42, feet + castle * 0.12, unit, 0.68, { flip, force: true, solid: true })
            }
        }

        // Woods along the shores: a row inside each edge, two along the top and the bottom.
        const trees = [images.tree1, images.tree2, images.tree3]
        const tree = (x: number, y: number) => {
            const size = (120 + next() * 30) * k
            return place(trees[Math.floor(next() * trees.length)], x + (next() - 0.5) * 26 * k, y + (next() - 0.5) * 18 * k, size, 0.86, { solid: true })
        }
        const step = 78 * k
        for (let x = left + step * 0.5; x < right; x += step) {
            tree(x, top + 120 * k)
            tree(x + step / 2, top + 170 * k)
            tree(x + step / 2, bottom - 40 * k)
        }
        for (let y = top + 230 * k; y < bottom - 30 * k; y += step * 0.9) {
            tree(left + 62 * k, y)
            tree(right - 62 * k, y + step * 0.45)
        }
        // Bushes and rocks on the open grass.
        const smalls = [images.bush, images.bush2, images.bush, images.rock, images.rock2]
        const count = Math.round((right - left) * (bottom - top) / (150 * 150 * k * k))
        for (let i = 0; i < count; i++) {
            const image = smalls[Math.floor(next() * smalls.length)]
            const rock = image === images.rock || image === images.rock2
            place(image, left + tile + next() * (right - left - 2 * tile), top + tile + next() * (bottom - top - 1.6 * tile),
                (rock ? 50 : 80) * k, rock ? 0.9 : 0.7, { solid: true })
        }
        props.sort((a, b) => a.y - b.y)
    }

    const draw = () => {
        if (!images || !ground) return
        const context = canvas.getContext('2d')!
        context.setTransform(1, 0, 0, 1, 0, 0)
        context.imageSmoothingEnabled = false
        context.clearRect(0, 0, canvas.width, canvas.height)
        context.drawImage(ground, 0, 0)
        const ratio = canvas.width / window.innerWidth
        context.setTransform(ratio, 0, 0, ratio, 0, 0)
        for (const p of props) {
            const index = (frame + p.phase) % p.frames
            context.save()
            context.translate(Math.round(p.x), Math.round(p.y - p.height * p.feet))
            if (p.flip) context.scale(-1, 1)
            context.drawImage(p.image, index * p.frame, 0, p.frame, p.image.height, -Math.round(p.size / 2), 0, Math.round(p.size), Math.round(p.height))
            context.restore()
        }
    }

    let pending = 0
    const relayout = () => {
        cancelAnimationFrame(pending)
        pending = requestAnimationFrame(() => { if (images) { layout(images); draw() } })
    }
    window.addEventListener('resize', relayout)
    const timer = window.setInterval(() => {
        if (!canvas.isConnected) return window.clearInterval(timer)
        if (document.hidden) return
        frame++
        draw()
    }, 1000 / FPS)
    load().then(loaded => { images = loaded; relayout() }).catch(() => { /* the water alone, behind the card */ })
}
