/** A box over the game. Its mouse events stay inside it, so clicking it never orders units around. */
export function createPanel(style: string): HTMLDivElement {
    const panel = document.createElement("div")
    panel.dataset.panel = ""
    panel.style.cssText = "position:fixed;z-index:10;border-radius:6px;background:rgba(0,0,0,.75);color:#fff;" +
        "font:13px monospace;max-width:calc(100vw - 20px);box-sizing:border-box;overflow-x:auto;" + style
    // Phaser also listens on the window: without this it would take these clicks as clicks on the world.
    // The release of a drag that ends over a panel still reaches the game.
    for (const type of ["mousedown", "touchstart", "wheel"])
        panel.addEventListener(type, event => event.stopPropagation())
    panel.addEventListener("contextmenu", event => event.preventDefault())
    document.body.appendChild(panel)
    return panel
}
