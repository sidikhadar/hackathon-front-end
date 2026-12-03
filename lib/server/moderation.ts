import 'server-only'
import { and, desc, eq, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { db, pool } from '@/lib/db'
import { alert, alertReport, profile, user } from '@/lib/db/schema'
import { HttpError } from '@/lib/server/session'

/** Nombre de personnes differentes qui doivent signaler un compte pour le bannir. */
export const BAN_THRESHOLD = 3

async function distinctReporters(userId: string) {
  const rows = await db
    .select({ n: sql<number>`count(distinct ${alertReport.reporterId})::int` })
    .from(alertReport)
    .where(eq(alertReport.reportedUserId, userId))
  return rows[0]?.n ?? 0
}

export async function banUser(userId: string) {
  await pool.query(
    `UPDATE "user" SET banned = true, "banReason" = 'false_alerts', "updatedAt" = now() WHERE id = $1 AND COALESCE(role, '') <> 'admin'`,
    [userId],
  )
  await pool.query(`DELETE FROM session WHERE "userId" = $1`, [userId])
  await pool.query(`DELETE FROM push_subscription WHERE "userId" = $1`, [userId])
}

export async function unbanUser(userId: string) {
  await pool.query(
    `UPDATE "user" SET banned = false, "banReason" = NULL, "updatedAt" = now() WHERE id = $1`,
    [userId],
  )
  await db.delete(alertReport).where(eq(alertReport.reportedUserId, userId))
}

export async function reportAlert(
  alertId: number,
  reporterId: string,
  reason: string | null,
) {
  const [a] = await db
    .select({ userId: alert.userId })
    .from(alert)
    .where(eq(alert.id, alertId))
    .limit(1)
  if (!a) throw new HttpError(404, 'not_found')
  if (a.userId === reporterId) throw new HttpError(400, 'own_alert')

  const inserted = await pool.query(
    `INSERT INTO alert_report ("alertId", "reporterId", "reportedUserId", reason)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT ("alertId", "reporterId") DO NOTHING
     RETURNING id`,
    [alertId, reporterId, a.userId, reason],
  )
  if (inserted.rowCount === 0) throw new HttpError(409, 'already_reported')

  const count = await distinctReporters(a.userId)
  if (count >= BAN_THRESHOLD) await banUser(a.userId)
  return { reports: count }
}

export async function hasReported(alertId: number, reporterId: string) {
  const rows = await db
    .select({ id: alertReport.id })
    .from(alertReport)
    .where(
      and(eq(alertReport.alertId, alertId), eq(alertReport.reporterId, reporterId)),
    )
    .limit(1)
  return rows.length > 0
}

export type AdminReport = {
  id: number
  alertId: number
  alertType: string
  reason: string | null
  createdAt: string
  reporterName: string
  reportedUserId: string
  reportedName: string
  reportedPhone: string | null
  reportedBanned: boolean
}

export type AdminUser = {
  id: string
  name: string
  phone: string | null
  neighborhood: string | null
  role: string | null
  banned: boolean
  reports: number
  createdAt: string
}

export async function listReports(): Promise<AdminReport[]> {
  const reporter = alias(user, 'reporter')
  const reported = alias(user, 'reported')
  const rows = await db
    .select({
      id: alertReport.id,
      alertId: alertReport.alertId,
      alertType: alert.type,
      reason: alertReport.reason,
      createdAt: alertReport.createdAt,
      reporterName: reporter.name,
      reportedUserId: alertReport.reportedUserId,
      reportedName: reported.name,
      reportedPhone: profile.phone,
      reportedBanned: reported.banned,
    })
    .from(alertReport)
    .innerJoin(alert, eq(alert.id, alertReport.alertId))
    .innerJoin(reporter, eq(reporter.id, alertReport.reporterId))
    .innerJoin(reported, eq(reported.id, alertReport.reportedUserId))
    .leftJoin(profile, eq(profile.userId, alertReport.reportedUserId))
    .orderBy(desc(alertReport.createdAt))
    .limit(200)

  return rows.map((r) => ({
    ...r,
    reportedBanned: r.reportedBanned ?? false,
    createdAt: r.createdAt.toISOString(),
  }))
}

export async function listUsers(): Promise<AdminUser[]> {
  const counts = db
    .select({
      userId: alertReport.reportedUserId,
      n: sql<number>`count(distinct ${alertReport.reporterId})::int`.as('n'),
    })
    .from(alertReport)
    .groupBy(alertReport.reportedUserId)
    .as('counts')

  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      phone: profile.phone,
      neighborhood: profile.neighborhood,
      role: user.role,
      banned: user.banned,
      reports: counts.n,
      createdAt: user.createdAt,
    })
    .from(user)
    .leftJoin(profile, eq(profile.userId, user.id))
    .leftJoin(counts, eq(counts.userId, user.id))
    .orderBy(sql`coalesce(${counts.n}, 0) desc`, desc(user.createdAt))
    .limit(500)

  return rows.map((r) => ({
    ...r,
    banned: r.banned ?? false,
    reports: r.reports ?? 0,
    createdAt: r.createdAt.toISOString(),
  }))
}

/**
 * Supprime definitivement un compte. Les alertes et le journal des reponses
 * sont conserves pour l'historique de l'administration.
 */
export async function deleteUser(userId: string) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const target = await client.query<{ role: string | null }>(
      `SELECT role FROM "user" WHERE id = $1 FOR UPDATE`,
      [userId],
    )
    if (target.rowCount === 0) throw new HttpError(404, 'not_found')
    if (target.rows[0].role === 'admin') throw new HttpError(400, 'cannot_delete_admin')

    await client.query(`DELETE FROM push_subscription WHERE "userId" = $1`, [userId])
    await client.query(`DELETE FROM alert_response WHERE "userId" = $1`, [userId])
    await client.query(`UPDATE alert SET status = 'resolved', "resolvedAt" = now() WHERE "userId" = $1 AND status = 'active'`, [userId])
    await client.query(`DELETE FROM alert_report WHERE "reportedUserId" = $1 OR "reporterId" = $1`, [userId])
    await client.query(`DELETE FROM profile WHERE "userId" = $1`, [userId])
    await client.query(`DELETE FROM "user" WHERE id = $1`, [userId])
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
