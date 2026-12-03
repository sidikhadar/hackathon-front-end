import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

// Opening a connection to Neon costs ~1 s, so the pool is kept on globalThis
// (survives dev reloads) and idle connections are kept alive instead of closed.
const globalForDb = globalThis as unknown as { pgPool?: Pool }

// Un seul Pool partage par Better Auth et Drizzle.
export const pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 5 * 60 * 1000,
    keepAlive: true,
  })

globalForDb.pgPool = pool

export const db = drizzle(pool, { schema })
