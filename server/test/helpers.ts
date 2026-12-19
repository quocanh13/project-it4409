import { openDatabase, type Db } from "../src/db"

/** The tests' database (see docker-compose.yml): tests that need it are skipped without it. */
export const TEST_URL = process.env.TEST_DATABASE_URL
export const needsDb = { skip: (TEST_URL ? false : "TEST_DATABASE_URL is not set") as string | false }

/** Every table emptied, children first. */
export async function clearTables(db: Db) {
    for (const table of ["match_replays", "match_players", "matches", "sessions", "users"]) await db.execute(`DELETE FROM ${table}`)
}

/** The tests' database, migrated and empty. */
export async function testDb(): Promise<Db> {
    const db = await openDatabase(TEST_URL!)
    await clearTables(db)
    return db
}
