/** The game server's URL from VITE_SERVER_URL at build time (e.g. https://game.example.com), or "" to use this
 * page's own origin. A trailing slash is ignored; a ws(s):// URL is accepted too. */
export const SERVER_URL = (import.meta.env.VITE_SERVER_URL ?? "")
    .trim()
    .replace(/^ws(s?):\/\//i, "http$1://")
    .replace(/\/+$/, "")

/** A REST API path on the configured server (same origin when VITE_SERVER_URL is empty). */
export const apiUrl = (path: string) => `${SERVER_URL}${path}`

/** The server's WebSocket: ?server= wins, then VITE_SERVER_URL, then this page's own server. */
export function wsUrl(query: Record<string, string>): string {
    const custom = new URLSearchParams(window.location.search).get("server")
    const base = custom ?? (SERVER_URL
        ? `${SERVER_URL.replace(/^http/i, "ws")}/ws`
        : `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws`)
    return `${base}?${new URLSearchParams(query)}`
}
