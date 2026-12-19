// The game's MySQL database (see docs/superpowers/specs/2026-12-19-database-design.md): a small pool, the
// migrations in ../migrations applied at start, and transactions.
import mysql from "mysql2/promise"
import m001 from "../migrations/001_init.sql"

/** Every migration, in order: [version, SQL]. A new one is added at the end, never changed once deployed. MySQL DDL
 * commits as it goes, so a migration that fails halfway is not undone: its CREATE TABLEs are IF NOT EXISTS, and the next start finishes it. */
export const MIGRATIONS: [number, string][] = [[1, m001]]

export interface Db {
    query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>
    execute(sql: string, params?: unknown[]): Promise<{ insertId: number, affectedRows: number }>
    /** Runs `run` in one transaction: committed when it returns, rolled back when it throws. */
    transaction<T>(run: (tx: Db) => Promise<T>): Promise<T>
    close(): Promise<void>
}

/** query and execute on a pool or one connection. Placeholders are filled by mysql2 (arrays for IN (?) and
 * VALUES ? included). */
function runner(on: Pick<mysql.Pool, "query">) {
    return {
        async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
            const [rows] = await on.query(sql, params)
            return rows as T[]
        },
        async execute(sql: string, params: unknown[] = []) {
            const [result] = await on.query(sql, params)
            const header = result as mysql.ResultSetHeader
            return { insertId: Number(header.insertId), affectedRows: header.affectedRows }
        }
    }
}

/** Connection options shared by the migration connection and the pool. Dates are in UTC both ways. MySQL 8 logs in
 * with caching_sha2_password, whose first login needs the server's RSA key; mysql2 only fetches it over TLS unless
 * allowed, so it is allowed for a MySQL on this machine only (no network path to tamper with). A remote MySQL needs
 * TLS (`?ssl=...` in the URL). */
function connectionOptions(url: string): mysql.ConnectionOptions {
    const host = new URL(url).hostname
    const local = host === "localhost" || host === "127.0.0.1" || host === "[::1]"
    return { uri: url, timezone: "Z", ...(local ? { allowPublicKeyRetrieval: true } : {}) }
}

/** Run on every connection: NOW(3) and the DEFAULT CURRENT_TIMESTAMP(3) columns follow the session's time zone,
 * and every date is stored in UTC. */
const UTC = "SET time_zone = '+00:00'"

/** Applies the migrations not applied yet, each recorded in schema_migrations. */
export async function migrate(url: string): Promise<void> {
    const connection = await mysql.createConnection({ ...connectionOptions(url), multipleStatements: true })
    try {
        await connection.query(UTC)
        await connection.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
            version INT PRIMARY KEY, applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3))`)
        const [rows] = await connection.query("SELECT version FROM schema_migrations")
        const done = new Set((rows as { version: number }[]).map(row => row.version))
        for (const [version, sql] of MIGRATIONS) {
            if (done.has(version)) continue
            await connection.query(sql)
            await connection.query("INSERT INTO schema_migrations (version) VALUES (?)", [version])
        }
    }
    finally { await connection.end() }
}

export async function openDatabase(url: string): Promise<Db> {
    await migrate(url)
    const pool = mysql.createPool({ ...connectionOptions(url), connectionLimit: 5 })
    // Queued on the new connection before anything else uses it.
    pool.on("connection", connection => { connection.query(UTC) })
    return {
        ...runner(pool),
        async transaction<T>(run: (tx: Db) => Promise<T>): Promise<T> {
            const connection = await pool.getConnection()
            try {
                await connection.beginTransaction()
                const tx: Db = { ...runner(connection), transaction: inner => inner(tx), close: async () => {} }
                const result = await run(tx)
                await connection.commit()
                return result
            }
            catch (error) {
                await connection.rollback()
                throw error
            }
            finally { connection.release() }
        },
        close: () => pool.end()
    }
}
