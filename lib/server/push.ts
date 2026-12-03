import 'server-only'
import webpush from 'web-push'
import { and, eq, inArray, isNotNull, ne } from 'drizzle-orm'
import { db } from '@/lib/db'
import { appSecret, profile, pushSubscription, user } from '@/lib/db/schema'
import { distanceMeters, NEARBY_RADIUS_M } from '@/lib/geo'

type VapidKeys = { publicKey: string; privateKey: string }

let cachedKeys: VapidKeys | null = null

/**
 * Les cles VAPID sont generees une seule fois puis stockees en base :
 * aucune variable d'environnement a configurer.
 */
export async function getVapidKeys(): Promise<VapidKeys> {
  if (cachedKeys) return cachedKeys
  const read = async () => {
    const [row] = await db
      .select({ value: appSecret.value })
      .from(appSecret)
      .where(eq(appSecret.key, 'vapid'))
    return row ? (JSON.parse(row.value) as VapidKeys) : null
  }
  let keys = await read()
  if (!keys) {
    const generated = webpush.generateVAPIDKeys()
    await db
      .insert(appSecret)
      .values({ key: 'vapid', value: JSON.stringify(generated) })
      .onConflictDoNothing()
    keys = (await read())!
  }
  cachedKeys = keys
  return keys
}

export async function saveSubscription(
  userId: string,
  sub: { endpoint: string; p256dh: string; auth: string },
) {
  await db
    .insert(pushSubscription)
    .values({ userId, ...sub })
    .onConflictDoUpdate({
      target: pushSubscription.endpoint,
      set: { userId, p256dh: sub.p256dh, auth: sub.auth },
    })
}

export async function deleteSubscription(userId: string, endpoint: string) {
  await db
    .delete(pushSubscription)
    .where(
      and(eq(pushSubscription.userId, userId), eq(pushSubscription.endpoint, endpoint)),
    )
}

/** Envoie une notification a tous les voisins dans le rayon de l'alerte. */
export async function notifyNeighbors(params: {
  alertId: number
  senderId: string
  lat: number | null
  lng: number | null
}) {
  const { alertId, senderId } = params

  let origin =
    params.lat != null && params.lng != null ? { lat: params.lat, lng: params.lng } : null
  if (!origin) {
    const [p] = await db
      .select({ lat: profile.lat, lng: profile.lng })
      .from(profile)
      .where(eq(profile.userId, senderId))
    if (p?.lat != null && p?.lng != null) origin = { lat: p.lat, lng: p.lng }
  }
  if (!origin) return

  const [sender] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, senderId))
  const firstName = sender?.name.trim().split(/\s+/)[0] ?? ''

  const neighbors = await db
    .select({ userId: profile.userId, lat: profile.lat, lng: profile.lng })
    .from(profile)
    .where(and(ne(profile.userId, senderId), isNotNull(profile.lat), isNotNull(profile.lng)))

  const nearby = neighbors
    .map((n) => ({ userId: n.userId, d: distanceMeters(origin, { lat: n.lat!, lng: n.lng! }) }))
    .filter((n) => n.d <= NEARBY_RADIUS_M)
  if (nearby.length === 0) return

  const distanceByUser = new Map(nearby.map((n) => [n.userId, n.d]))
  const subs = await db
    .select()
    .from(pushSubscription)
    .where(inArray(pushSubscription.userId, [...distanceByUser.keys()]))
  if (subs.length === 0) return

  const keys = await getVapidKeys()
  webpush.setVapidDetails('mailto:contact@jiran.mr', keys.publicKey, keys.privateKey)

  const expired: number[] = []
  await Promise.all(
    subs.map(async (s) => {
      const d = distanceByUser.get(s.userId) ?? 0
      const where = d < 1000 ? `${d} m` : `${(d / 1000).toFixed(1)} km`
      const payload = JSON.stringify({
        title: `ALERTE · ${firstName} a besoin d'aide`,
        body: `À ${where} de vous — يحتاج إلى مساعدة`,
        url: `/alerts/${alertId}`,
        tag: `alert-${alertId}`,
      })
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 60 * 60, urgency: 'high' },
        )
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) expired.push(s.id)
        else console.error('[push] send failed', status)
      }
    }),
  )
  if (expired.length > 0) {
    await db.delete(pushSubscription).where(inArray(pushSubscription.id, expired))
  }
}
