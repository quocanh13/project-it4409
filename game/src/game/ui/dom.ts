/** A new element with an optional class and text. */
export const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) => {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined) node.textContent = text
    return node
}

/** Milliseconds as mm:ss (minutes may pass 59: 75:03). */
export const formatDuration = (ms: number) => {
    const seconds = Math.max(0, Math.round(ms / 1000))
    return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
