import 'server-only'
import { and, count, eq, gt, isNotNull, ne } from 'drizzle-orm'
import { db } from '@/lib/db'
import { alert, alertResponse, profile, user } from '@/lib/db/schema'
import { HttpError } from '@/lib/server/session'
import { distanceMeters } from '@/lib/geo'
import type { Profile, ProfileStats } from '@/lib/api-types'

export async function getProfile(userId: string): Promise<Profile | null> {
  const [row] = await db
    .select({
      id: user.id,
      name: user.name,
      createdAt: user.createdAt,
      phone: profile.phone,
      neighborhood: profile.neighborhood,
      emergencyName: profile.emergencyName,
      emergencyPhone: profile.emergencyPhone,
      lat: profile.lat,
      lng: profile.lng,
    })
    .from(user)
    .leftJoin(profile, eq(profile.userId, user.id))
    .where(eq(user.id, userId))
  if (!row || !row.phone) return null
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    neighborhood: row.neighborhood ?? '',
    emergencyName: row.emergencyName ?? '',
    emergencyPhone: row.emergencyPhone ?? '',
    lat: row.lat,
    lng: row.lng,
    createdAt: row.createdAt.toISOString(),
  }
}

/** Cree le profil juste apres l'inscription (une seule fois). */
export async function createProfile(
  userId: string,
  input: {
    phone: string
    neighborhood: string
    emergencyName: string
    emergencyPhone: string
  },
) {
  const inserted = await db
    .insert(profile)
    .values({
      userId,
      phone: input.phone,
      neighborhood: input.neighborhood || null,
      emergencyName: input.emergencyName || null,
      emergencyPhone: input.emergencyPhone || null,
    })
    .onConflictDoNothing()
    .returning({ userId: profile.userId })
  if (inserted.length === 0) throw new HttpError(409, 'profile_exists')
}

export async function updateProfile(
  userId: string,
  input: {
    name?: string
    neighborhood?: string
    emergencyName?: string
    emergencyPhone?: string
  },
) {
  const { name, ...rest } = input
  if (name) {
    await db
      .update(user)
      .set({ name, updatedAt: new Date() })
      .where(eq(user.id, userId))
  }
  const fields = Object.fromEntries(
    Object.entries(rest)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, v || null]),
  )
  if (Object.keys(fields).length > 0) {
    const updated = await db
      .update(profile)
      .set({ ...fields, updatedAt: new Date() })
      .where(eq(profile.userId, userId))
      .returning({ userId: profile.userId })
    if (updated.length === 0) throw new HttpError(404, 'no_profile')
  }
}

const ACTIVE_WINDOW_MS = 24 * 60 * 60 * 1000
const NEIGHBOR_RADIUS_M = 5000

/** Compteurs reels pour l'accueil et le profil. */
export async function getStats(userId: string): Promise<ProfileStats> {
  const since = new Date(Date.now() - ACTIVE_WINDOW_MS)
  const [[alertsRow], [helpedRow], me, others] = await Promise.all([
    db.select({ n: count() }).from(alert).where(eq(alert.userId, userId)),
    db
      .select({ n: count() })
      .from(alertResponse)
      .where(eq(alertResponse.userId, userId)),
    db
      .select({ lat: profile.lat, lng: profile.lng })
      .from(profile)
      .where(eq(profile.userId, userId)),
    db
      .select({ lat: profile.lat, lng: profile.lng })
      .from(profile)
      .where(
        and(
          ne(profile.userId, userId),
          isNotNull(profile.lat),
          isNotNull(profile.lng),
          gt(profile.locationUpdatedAt, since),
        ),
      )
      .limit(5000),
  ])
  const origin = me[0]
  let neighborsNearby = 0
  if (origin?.lat != null && origin.lng != null) {
    const o = { lat: origin.lat, lng: origin.lng }
    neighborsNearby = others.filter(
      (p) => distanceMeters(o, { lat: p.lat!, lng: p.lng! }) <= NEIGHBOR_RADIUS_M,
    ).length
  }
  return {
    alertsSent: alertsRow?.n ?? 0,
    helped: helpedRow?.n ?? 0,
    neighborsNearby,
  }
}

export async function updatePosition(
  userId: string,
  pos: { lat: number; lng: number },
) {
  await db
    .update(profile)
    .set({ lat: pos.lat, lng: pos.lng, locationUpdatedAt: new Date() })
    .where(eq(profile.userId, userId))
}
