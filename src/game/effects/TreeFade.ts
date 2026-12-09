import { FlyingUnit } from "../entities/units/FlyingUnit"
import { Unit } from "../entities/units/Unit"
import { Tree } from "../entities/resources/Tree"
import type { GameScene } from "../scenes/GameScene"

/** How see-through a tree gets when a unit is behind it. */
const FADED = 0.45
/** Time (ms) from solid to faded, and back. */
const FADE_TIME = 200
/** Side (px) of the buckets the trees are sorted into. */
const BUCKET = 128

/**
 * Trees turn see-through while a unit stands behind them, so that it can still be seen. "Behind" goes by
 * the depths (GameScene gives units and resources theirs by where their feet are). Trees do not move: they
 * are put into buckets once, and a unit is only compared with the trees around it.
 */
export class TreeFade {
    private buckets = new Map<string, Tree[]>()
    /** The trees that are not solid at the moment. */
    private faded = new Set<Tree>()
    private reach = { x: 0, y: 0 }

    constructor(private scene: GameScene) {
        for (const object of scene.gamePhysics.resources.getChildren()) {
            if (!(object instanceof Tree)) continue
            const key = `${Math.floor(object.x / BUCKET)},${Math.floor(object.y / BUCKET)}`
            const bucket = this.buckets.get(key)
            if (bucket) bucket.push(object)
            else this.buckets.set(key, [object])
            this.reach.x = Math.max(this.reach.x, object.getWidth())
            this.reach.y = Math.max(this.reach.y, object.getHeight())
        }
    }

    update(delta: number) {
        const hiding = new Set<Tree>()
        for (const faction of this.scene.gamePhysics.factions) {
            for (const object of faction?.units.getChildren() ?? []) {
                const unit = object as Unit
                if (!(unit instanceof FlyingUnit)) this.findTreesOver(unit, hiding)
            }
        }
        for (const tree of hiding) this.faded.add(tree)

        const step = (1 - FADED) * delta / FADE_TIME
        for (const tree of this.faded) {
            // A felled tree is a stump (not active): it hides nobody.
            const target = hiding.has(tree) && tree.active ? FADED : 1
            const alpha = target < tree.alpha ? Math.max(target, tree.alpha - step) : Math.min(target, tree.alpha + step)
            tree.setAlpha(alpha)
            if (alpha === 1) this.faded.delete(tree)
        }
    }

    private findTreesOver(unit: Unit, found: Set<Tree>) {
        const foot = unit.y + unit.getHeight() / 2
        const left = Math.floor((unit.x - this.reach.x) / BUCKET), right = Math.floor((unit.x + this.reach.x) / BUCKET)
        const top = Math.floor((unit.y - this.reach.y) / BUCKET), bottom = Math.floor((unit.y + this.reach.y) / BUCKET)
        for (let cx = left; cx <= right; cx++) {
            for (let cy = top; cy <= bottom; cy++) {
                for (const tree of this.buckets.get(`${cx},${cy}`) ?? []) {
                    if (!tree.active || unit.depth >= tree.depth) continue
                    if (Math.abs(unit.x - tree.x) >= (tree.getWidth() + unit.getWidth()) * 0.4) continue
                    if (foot > tree.y - tree.getHeight() / 2) found.add(tree)
                }
            }
        }
    }
}
