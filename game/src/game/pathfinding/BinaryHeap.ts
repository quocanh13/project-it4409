/**
 * Min-heap of integer items (cell indices) ordered by a number key.
 * The same item may be pushed several times; a search skips the copies of a cell it has already closed
 * ("lazy deletion"), which is simpler and usually faster than a decrease-key operation.
 */
export class BinaryHeap {
    private items: Int32Array
    private keys: Float64Array
    size = 0

    constructor(capacity = 1024) {
        this.items = new Int32Array(capacity)
        this.keys = new Float64Array(capacity)
    }

    clear(): void {
        this.size = 0
    }

    push(item: number, key: number): void {
        if (this.size === this.items.length) this.grow()
        let i = this.size++
        while (i > 0) {
            const parent = (i - 1) >> 1
            if (this.keys[parent] <= key) break
            this.items[i] = this.items[parent]
            this.keys[i] = this.keys[parent]
            i = parent
        }
        this.items[i] = item
        this.keys[i] = key
    }

    /** Removes and returns the item with the smallest key. The heap must not be empty. */
    pop(): number {
        const top = this.items[0]
        const last = --this.size
        if (last > 0) {
            const item = this.items[last]
            const key = this.keys[last]
            let i = 0
            while (true) {
                let child = 2 * i + 1
                if (child >= last) break
                if (child + 1 < last && this.keys[child + 1] < this.keys[child]) child++
                if (this.keys[child] >= key) break
                this.items[i] = this.items[child]
                this.keys[i] = this.keys[child]
                i = child
            }
            this.items[i] = item
            this.keys[i] = key
        }
        return top
    }

    private grow(): void {
        const items = new Int32Array(this.items.length * 2)
        items.set(this.items)
        const keys = new Float64Array(this.keys.length * 2)
        keys.set(this.keys)
        this.items = items
        this.keys = keys
    }
}
