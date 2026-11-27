class Node<T> {
    value: T;
    next: Node<T> | null;

    constructor(value: T) {
        this.value = value;
        this.next = null;
    }
}

export class Queue<T> {
    head: Node<T> | null;
    tail: Node<T> | null;

    constructor() {
        this.head = null;
        this.tail = null;
    }

    push(value: T): void {
        const node = new Node<T>(value);

        if (this.head === null) {
            this.head = this.tail = node;
            return;
        }

        this.tail!.next = node;
        this.tail = node;
    }

    pop(): T | null {
        if (this.head === null) {
            return null;
        }

        const result = this.head.value;
        this.head = this.head.next;

        if (this.head === null) {
            this.tail = null;
        }

        return result;
    }

    peek(): T | null {
        return this.head?.value ?? null;
    }

    isEmpty(): boolean {
        return this.head === null;
    }
}