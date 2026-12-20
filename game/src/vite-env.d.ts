/// <reference types="vite/client" />

interface ImportMetaEnv {
    /** The game server's URL when the page is served from another origin (see network/server.ts). */
    readonly VITE_SERVER_URL?: string
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}

/** The commit the game was built from (vite/config.*.mjs). */
declare const __GAME_VERSION__: string
