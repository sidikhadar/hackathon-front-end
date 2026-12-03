import 'server-only'
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import {
  alert,
  alertResponse,
  profile,
  responseLog,
  user,
} from '@/lib/db/schema'
import { distanceMeters, NEARBY_RADIUS_M } from '@/lib/geo'
import { HttpError } from '@/lib/server/session'
import type {
  AlertDetail,
  AlertStatus,
  AlertSummary,
  HistoryItem,
  Responder,
  ResponseStatus,
} from '@/lib/api-types'

/** Une alerte non close depuis 6 h est consideree comme expiree. */
const ACTIVE_WINDOW_MS = 6 * 60 * 60 * 1000
const MAX_ALERTS_PER_HOUR = 5

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name

async function getUserPosition(userId: string) {
  const [p] = await db
    .select({ lat: profile.lat, lng: profile.lng })
    .from(profile)
    .where(eq(profile.userId, userId))
  return p?.lat != null && p?.lng != null ? { lat: p.lat, lng: p.lng } : null
}

async function countResponders(alertIds: number[]) {
  if (alertIds.length === 0) return new Map<number, number>()
  const rows = await db
    .select({
      alertId: alertResponse.alertId,
      n: sql<number>`count(*)::int`,
    })
    .from(alertResponse)
    .where(inArray(alertResponse.alertId, alertIds))
    .groupBy(alertResponse.alertId)
  return new Map(rows.map((r) => [r.alertId, r.n]))
}

async function myResponses(userId: string, alertIds: number[]) {
  if (alertIds.length === 0) return new Map<number, ResponseStatus>()
  const rows = await db
    .select({ alertId: alertResponse.alertId, status: alertResponse.status })
    .from(alertResponse)
    .where(
      and(
        eq(alertResponse.userId, userId),
        inArray(alertResponse.alertId, alertIds),
      ),
    )
  return new Map(rows.map((r) => [r.alertId, r.status as ResponseStatus]))
}

type AlertRow = {
  id: number
  userId: string
  type: string
  status: string
  lat: number | null
  lng: number | null
  note: string | null
  createdAt: Date
  resolvedAt: Date | null
  victimName: string
  neighborhood: string | null
}

const alertColumns = {
  id: alert.id,
  userId: alert.userId,
  type: alert.type,
  status: alert.status,
  lat: alert.lat,
  lng: alert.lng,
  note: alert.note,
  reachM: alert.reachM,
  createdAt: alert.createdAt,
  resolvedAt: alert.resolvedAt,
  victimName: user.name,
  neighborhood: profile.neighborhood,
}

function isLive(row: Pick<AlertRow, 'status' | 'createdAt'>) {
  return (
    row.status === 'active' &&
    Date.now() - row.createdAt.getTime() < ACTIVE_WINDOW_MS
  )
}

function toSummary(
  row: AlertRow,
  viewerId: string,
  viewerPos: { lat: number; lng: number } | null,
  responders: number,
  myResponse: ResponseStatus | null,
): AlertSummary {
  const live = isLive(row)
  const hasPos = row.lat != null && row.lng != null
  // La position exacte n'est plus partagee une fois l'alerte terminee.
  const sharePos = hasPos && (live || row.userId === viewerId)
  return {
    id: row.id,
    type: row.type,
    status: (live ? 'active' : 'resolved') as AlertStatus,
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    lat: sharePos ? row.lat : null,
    lng: sharePos ? row.lng : null,
    distanceM:
      viewerPos && hasPos
        ? distanceMeters(viewerPos, { lat: row.lat!, lng: row.lng! })
        : null,
    note: row.note,
    victimName: firstName(row.victimName),
    neighborhood: row.neighborhood,
    respondersCount: responders,
    isMine: row.userId === viewerId,
    myResponse,
  }
}

/** Alertes actives des autres utilisateurs dans le rayon du voisin. */
export async function listNearbyAlerts(viewerId: string) {
  const since = new Date(Date.now() - ACTIVE_WINDOW_MS)
  const [viewerPos, rows] = await Promise.all([
    getUserPosition(viewerId),
    db
      .select(alertColumns)
      .from(alert)
      .innerJoin(user, eq(user.id, alert.userId))
      .leftJoin(profile, eq(profile.userId, alert.userId))
      .where(and(eq(alert.status, 'active'), gte(alert.createdAt, since)))
      .orderBy(desc(alert.createdAt))
      .limit(100),
  ])

  const others = rows.filter((r) => r.userId !== viewerId)
  const ids = others.map((r) => r.id)
  const [counts, mine] = await Promise.all([
    countResponders(ids),
    myResponses(viewerId, ids),
  ])

  const reachById = new Map(others.map((r) => [r.id, Math.max(r.reachM, NEARBY_RADIUS_M)]))
  return others
    .map((r) =>
      toSummary(r, viewerId, viewerPos, counts.get(r.id) ?? 0, mine.get(r.id) ?? null),
    )
    .filter((a) => a.distanceM == null || a.distanceM <= reachById.get(a.id)!)
    .sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity))
}

async function loadAlert(alertId: number) {
  const [row] = await db
    .select(alertColumns)
    .from(alert)
    .innerJoin(user, eq(user.id, alert.userId))
    .leftJoin(profile, eq(profile.userId, alert.userId))
    .where(eq(alert.id, alertId))
  if (!row) throw new HttpError(404, 'not_found')
  return row
}

export async function getAlertDetail(
  alertId: number,
  viewerId: string,
): Promise<AlertDetail> {
  const responsesQuery = db
    .select({
      userId: alertResponse.userId,
      status: alertResponse.status,
      lat: alertResponse.lat,
      lng: alertResponse.lng,
      updatedAt: alertResponse.updatedAt,
      name: user.name,
      phone: profile.phone,
    })
    .from(alertResponse)
    .innerJoin(user, eq(user.id, alertResponse.userId))
    .leftJoin(profile, eq(profile.userId, alertResponse.userId))
    .where(eq(alertResponse.alertId, alertId))
    .orderBy(alertResponse.createdAt)

  const [row, responseRows, viewerPos] = await Promise.all([
    loadAlert(alertId),
    responsesQuery,
    getUserPosition(viewerId),
  ])
  const isOwner = row.userId === viewerId

  const mine = responseRows.find((r) => r.userId === viewerId)
  // Un tiers ne peut consulter qu'une alerte active ; l'historique reste prive.
  if (!isOwner && !mine && !isLive(row)) throw new HttpError(404, 'not_found')

  const summary = toSummary(
    row,
    viewerId,
    viewerPos,
    responseRows.length,
    (mine?.status as ResponseStatus) ?? null,
  )
  const victimPos =
    row.lat != null && row.lng != null ? { lat: row.lat, lng: row.lng } : null
  const live = summary.status === 'active'

  const visible = isOwner ? responseRows : mine ? [mine] : []
  const responders: Responder[] = visible.map((r) => {
    const sharePos = live && r.lat != null && r.lng != null
    return {
      userId: r.userId,
      name: firstName(r.name),
      status: r.status as ResponseStatus,
      lat: sharePos ? r.lat : null,
      lng: sharePos ? r.lng : null,
      distanceM:
        sharePos && victimPos
          ? distanceMeters(victimPos, { lat: r.lat!, lng: r.lng! })
          : null,
      phone: isOwner && live ? (r.phone ?? null) : null,
      updatedAt: r.updatedAt.toISOString(),
    }
  })

  let victimPhone: string | null = null
  let victimEmergencyName: string | null = null
  let victimEmergencyPhone: string | null = null
  if (isOwner || (mine && live)) {
    const [p] = await db
      .select({
        phone: profile.phone,
        emergencyName: profile.emergencyName,
        emergencyPhone: profile.emergencyPhone,
      })
      .from(profile)
      .where(eq(profile.userId, row.userId))
    victimPhone = p?.phone ?? null
    victimEmergencyName = p?.emergencyName || null
    victimEmergencyPhone = p?.emergencyPhone || null
  }

  return {
    ...summary,
    victimPhone,
    victimEmergencyName,
    victimEmergencyPhone,
    responders,
  }
}

/** Alerte active de l'utilisateur (une seule a la fois). */
export async function getMyActiveAlertId(userId: string) {
  const since = new Date(Date.now() - ACTIVE_WINDOW_MS)
  const [row] = await db
    .select({ id: alert.id })
    .from(alert)
    .where(
      and(
        eq(alert.userId, userId),
        eq(alert.status, 'active'),
        gte(alert.createdAt, since),
      ),
    )
    .orderBy(desc(alert.createdAt))
    .limit(1)
  return row?.id ?? null
}

export async function createAlert(
  userId: string,
  input: { type: string; lat?: number | null; lng?: number | null; note?: string },
) {
  // Une alerte active a la fois : on renvoie celle qui existe deja.
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000)
  const [existing, [{ n }]] = await Promise.all([
    getMyActiveAlertId(userId),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(alert)
      .where(and(eq(alert.userId, userId), gte(alert.createdAt, hourAgo))),
  ])
  if (existing) return { id: existing, created: false }
  if (n >= MAX_ALERTS_PER_HOUR) throw new HttpError(429, 'too_many_alerts')

  const lat = input.lat ?? null
  const lng = input.lng ?? null
  const [[row]] = await Promise.all([
    db
      .insert(alert)
      .values({ userId, type: input.type, lat, lng, note: input.note || null })
      .returning({ id: alert.id }),
    lat != null && lng != null
      ? db
          .update(profile)
          .set({ lat, lng, locationUpdatedAt: new Date() })
          .where(eq(profile.userId, userId))
      : null,
  ])
  return { id: row.id, created: true }
}

export async function resolveAlert(alertId: number, userId: string) {
  const updated = await db
    .update(alert)
    .set({ status: 'resolved', resolvedAt: new Date() })
    .where(and(eq(alert.id, alertId), eq(alert.userId, userId)))
    .returning({ id: alert.id })
  if (updated.length === 0) throw new HttpError(404, 'not_found')
}

export async function respondToAlert(
  alertId: number,
  userId: string,
  input: { status?: ResponseStatus; lat?: number | null; lng?: number | null },
) {
  const [row, [existing]] = await Promise.all([
    loadAlert(alertId),
    db
      .select({ status: alertResponse.status })
      .from(alertResponse)
      .where(
        and(eq(alertResponse.alertId, alertId), eq(alertResponse.userId, userId)),
      )
      .limit(1),
  ])
  if (row.userId === userId) throw new HttpError(400, 'own_alert')
  if (!isLive(row)) throw new HttpError(409, 'alert_closed')

  const now = new Date()
  const lat = input.lat ?? null
  const lng = input.lng ?? null

  const action = input.status ?? 'coming'
  const shouldLog =
    !existing || (input.status && input.status !== existing.status)

  await Promise.all([
    shouldLog ? logResponse(alertId, userId, action, lat, lng) : null,
    upsertResponse(),
  ])

  function upsertResponse() {
    return db
    .insert(alertResponse)
    .values({ alertId, userId, status: input.status ?? 'coming', lat, lng })
    .onConflictDoUpdate({
      target: [alertResponse.alertId, alertResponse.userId],
      set: {
        ...(input.status ? { status: input.status } : {}),
        ...(lat != null && lng != null ? { lat, lng } : {}),
        updatedAt: now,
      },
    })
  }
}

export async function cancelResponse(alertId: number, userId: string) {
  const deleted = await db
    .delete(alertResponse)
    .where(
      and(eq(alertResponse.alertId, alertId), eq(alertResponse.userId, userId)),
    )
    .returning({ lat: alertResponse.lat, lng: alertResponse.lng })
  if (deleted.length > 0) {
    await logResponse(alertId, userId, 'cancelled', deleted[0].lat, deleted[0].lng)
  }
}

/** Trace permanente pour l'admin : nom et telephone copies au moment de l'action. */
async function logResponse(
  alertId: number,
  userId: string,
  action: string,
  lat: number | null,
  lng: number | null,
) {
  const [who] = await db
    .select({ name: user.name, phone: profile.phone })
    .from(user)
    .leftJoin(profile, eq(profile.userId, user.id))
    .where(eq(user.id, userId))
    .limit(1)
  await db.insert(responseLog).values({
    alertId,
    userId,
    name: who?.name ?? '?',
    phone: who?.phone ?? null,
    action,
    lat,
    lng,
  })
}

export async function listHistory(userId: string): Promise<HistoryItem[]> {
  const [own, helped] = await Promise.all([
    db
      .select(alertColumns)
      .from(alert)
      .innerJoin(user, eq(user.id, alert.userId))
      .leftJoin(profile, eq(profile.userId, alert.userId))
      .where(eq(alert.userId, userId))
      .orderBy(desc(alert.createdAt))
      .limit(50),
    db
      .select(alertColumns)
      .from(alertResponse)
      .innerJoin(alert, eq(alert.id, alertResponse.alertId))
      .innerJoin(user, eq(user.id, alert.userId))
      .leftJoin(profile, eq(profile.userId, alert.userId))
      .where(eq(alertResponse.userId, userId))
      .orderBy(desc(alert.createdAt))
      .limit(50),
  ])

  const counts = await countResponders([...own, ...helped].map((r) => r.id))
  const toItem = (r: AlertRow, role: HistoryItem['role']): HistoryItem => ({
    id: r.id,
    type: r.type,
    status: isLive(r) ? 'active' : 'resolved',
    role,
    createdAt: r.createdAt.toISOString(),
    neighborhood: r.neighborhood,
    respondersCount: counts.get(r.id) ?? 0,
  })

  return [
    ...own.map((r) => toItem(r, 'victim')),
    ...helped.map((r) => toItem(r, 'responder')),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
