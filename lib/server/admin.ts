import 'server-only'
import { desc, eq, exists, ilike, inArray, or, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { alert, profile, responseLog, user } from '@/lib/db/schema'
import { HttpError, requireUser } from '@/lib/server/session'

export async function isAdmin(userId: string) {
  const rows = await db.execute<{ role: string | null }>(
    sql`SELECT role FROM "user" WHERE id = ${userId} LIMIT 1`,
  )
  return rows.rows[0]?.role === 'admin'
}

/** Utilisateur connecte ET admin, sinon 401/403. Verifie en base a chaque appel. */
export async function requireAdmin() {
  const me = await requireUser()
  if (!(await isAdmin(me.id))) throw new HttpError(403, 'forbidden')
  return me
}

export type AdminResponder = {
  userId: string
  name: string
  phone: string | null
  action: string
  lat: number | null
  lng: number | null
  createdAt: string
}

export type AdminAlert = {
  id: number
  type: string
  status: string
  createdAt: string
  victimName: string
  victimPhone: string | null
  neighborhood: string | null
  lat: number | null
  lng: number | null
  log: AdminResponder[]
}

export async function listAdminAlerts(search = ''): Promise<AdminAlert[]> {
  const term = search.trim().replace(/^#/, '')
  const pattern = `%${term.replace(/[\\%_]/g, '\\$&')}%`
  const matches = term
    ? or(
        ilike(sql<string>`${alert.id}::text`, pattern),
        ilike(user.name, pattern),
        ilike(profile.phone, pattern),
        exists(
          db.select({ id: responseLog.id }).from(responseLog).where(
            sql`${responseLog.alertId} = ${alert.id} AND (${ilike(responseLog.name, pattern)} OR ${ilike(responseLog.phone, pattern)})`,
          ),
        ),
      )
    : undefined

  const alerts = await db
    .select({
      id: alert.id,
      type: alert.type,
      status: alert.status,
      createdAt: alert.createdAt,
      victimName: user.name,
      victimPhone: profile.phone,
      neighborhood: profile.neighborhood,
      lat: alert.lat,
      lng: alert.lng,
    })
    .from(alert)
    .innerJoin(user, eq(user.id, alert.userId))
    .leftJoin(profile, eq(profile.userId, alert.userId))
    .where(matches)
    .orderBy(desc(alert.createdAt))
    .limit(100)

  if (alerts.length === 0) return []

  const logs = await db
    .select()
    .from(responseLog)
    .where(inArray(responseLog.alertId, alerts.map((a) => a.id)))
    .orderBy(responseLog.createdAt)

  return alerts.map((a) => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
    log: logs
      .filter((l) => l.alertId === a.id)
      .map((l) => ({
        userId: l.userId,
        name: l.name,
        phone: l.phone,
        action: l.action,
        lat: l.lat,
        lng: l.lng,
        createdAt: l.createdAt.toISOString(),
      })),
  }))
}
