import "./frames.css"

/** A box over the game. Its mouse events stay inside it, so clicking it never orders units around. */
export function createPanel(style: string): HTMLDivElement {
    const panel = document.createElement("div")
    panel.className = "game-panel"
    panel.dataset.panel = ""
    panel.style.cssText = "position:fixed;z-index:10;" +
        "font:13px 'Segoe UI',Arial,sans-serif;max-width:calc(100vw - 20px);box-sizing:border-box;overflow-x:auto;" + style
    // Phaser also listens on the window: without this it would take these clicks as clicks on the world.
    // The release of a drag that ends over a panel still reaches the game.
    for (const type of ["mousedown", "touchstart", "wheel"])
        panel.addEventListener(type, event => event.stopPropagation())
    panel.addEventListener("contextmenu", event => event.preventDefault())
    document.body.appendChild(panel)
    return panel
}
