/** The server's REST API (server/src/api.ts): accounts, match history, replays. The session is a cookie. */
export interface User { id: number, username: string, displayName: string }

export class ApiError extends Error {
    constructor(readonly status: number, readonly code: string) { super(code) }
}

import { apiUrl } from './server'

async function call<T>(method: 'GET' | 'POST', path: string, body?: object): Promise<T> {
    const response = await fetch(apiUrl(path), {
        method, credentials: 'include',
        headers: body ? { 'content-type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined
    })
    if (response.status === 204) return undefined as T
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new ApiError(response.status, data.error ?? `HTTP_${response.status}`)
    return data as T
}

export type PlayerResult = 'win' | 'lose' | 'left'
export interface MatchSummary {
    id: number, map: string, startedAt: string, durationS: number | null
    status: 'playing' | 'finished' | 'abandoned' | 'desync'
    you: { slot: number, result: PlayerResult | null }
    players: { slot: number, name: string, result: PlayerResult | null }[]
    replay: boolean
}
export interface Stats { matches: number, wins: number, losses: number, left: number }

export const api = {
    /** The signed-in user, or null; throws ApiError 503 when the server has no database (no accounts). */
    async me(): Promise<User | null> {
        try { return (await call<{ user: User }>('GET', '/api/me')).user }
        catch (error) {
            if (error instanceof ApiError && error.status === 401) return null
            throw error
        }
    },
    register: (username: string, password: string, displayName?: string) =>
        call<{ user: User }>('POST', '/api/register', { username, password, ...(displayName ? { displayName } : {}) }).then(r => r.user),
    login: (username: string, password: string) => call<{ user: User }>('POST', '/api/login', { username, password }).then(r => r.user),
    logout: () => call<void>('POST', '/api/logout', {}),
    stats: () => call<Stats>('GET', '/api/me/stats'),
    matches: (before?: number) =>
        call<{ matches: MatchSummary[] }>('GET', `/api/matches?mine=1${before ? `&before=${before}` : ''}`).then(r => r.matches)
}

const MESSAGES: Record<string, string> = {
    USERNAME_TAKEN: 'Tên đăng nhập đã có người dùng.',
    INVALID_USERNAME: 'Tên đăng nhập 3–20 ký tự: chữ không dấu, số hoặc _.',
    INVALID_PASSWORD: 'Mật khẩu 8–72 ký tự.',
    INVALID_DISPLAY_NAME: 'Tên hiển thị 1–24 ký tự.',
    INVALID_CREDENTIALS: 'Sai tên hoặc mật khẩu.',
    TOO_MANY_ATTEMPTS: 'Thử quá nhiều lần: thử lại sau ít phút.',
    NO_DATABASE: 'Server chưa bật tài khoản.',
    UNAUTHORIZED: 'Hãy đăng nhập.'
}

/** What to tell the player about a failed call. */
export function errorText(error: unknown): string {
    return error instanceof ApiError ? MESSAGES[error.code] ?? 'Có lỗi, hãy thử lại.' : 'Không kết nối được server.'
}
