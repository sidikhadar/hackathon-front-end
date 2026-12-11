import 'server-only'
import * as webpush from 'web-push'
import { and, eq, inArray, isNotNull, ne } from 'drizzle-orm'
import { db } from '@/lib/db'
import { alert, appSecret, profile, pushSubscription, user } from '@/lib/db/schema'
import { distanceMeters } from '@/lib/geo'
import { isTrustedPushEndpoint } from '@/lib/push-endpoint'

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

/** Paliers de +350 m, limites au quartier (max 2,1 km) : l'alerte reste entre voisins. */
const REACH_STEPS_M = [350, 700, 1050, 1400, 1750, 2100]
const MIN_REACHABLE = 3

type Sub = typeof pushSubscription.$inferSelect

async function sendPush(
  subs: Sub[],
  build: (s: Sub) => { title: string; body: string; url: string; tag: string },
) {
  if (subs.length === 0) return 0
  const keys = await getVapidKeys()
  webpush.setVapidDetails('mailto:contact@jiran.mr', keys.publicKey, keys.privateKey)
  const expired: number[] = []
  let sent = 0
  await Promise.all(
    subs.map(async (s) => {
      if (!isTrustedPushEndpoint(s.endpoint)) return
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(build(s)),
          { TTL: 60 * 60, urgency: 'high' },
        )
        sent++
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
  return sent
}

/** Notification d'essai envoyee uniquement aux appareils de l'utilisateur. */
export async function sendTestPush(userId: string) {
  const subs = await db.select().from(pushSubscription).where(eq(pushSubscription.userId, userId))
  return sendPush(subs, () => ({
    title: "ALERTE · Test a besoin d'aide",
    body: 'À 120 m de vous — يحتاج إلى مساعدة (test)',
    url: '/home',
    tag: 'alert-test',
  }))
}

/**
 * Envoie l'alerte aux voisins les plus proches : on commence a 350 m et on
 * elargit de 350 m en 350 m jusqu'a trouver assez de voisins (max 2,1 km).
 */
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

  const maxReach = REACH_STEPS_M[REACH_STEPS_M.length - 1]
  const candidates = neighbors
    .map((n) => ({ userId: n.userId, d: distanceMeters(origin, { lat: n.lat!, lng: n.lng! }) }))
    .filter((n) => n.d <= maxReach)
  if (candidates.length === 0) return

  const distanceByUser = new Map(candidates.map((n) => [n.userId, n.d]))
  const allSubs = await db
    .select()
    .from(pushSubscription)
    .where(inArray(pushSubscription.userId, [...distanceByUser.keys()]))
  const reachableUsers = [...new Set(allSubs.map((s) => s.userId))]
    .map((id) => distanceByUser.get(id)!)
    .sort((a, b) => a - b)
  if (reachableUsers.length === 0) return

  const enough = Math.min(MIN_REACHABLE, reachableUsers.length)
  const farthestNeeded = reachableUsers[enough - 1]
  const reach = REACH_STEPS_M.find((step) => step >= farthestNeeded) ?? maxReach

  await db.update(alert).set({ reachM: reach }).where(eq(alert.id, alertId))

  const subs = allSubs.filter((s) => distanceByUser.get(s.userId)! <= reach)
  await sendPush(subs, (s) => {
    const d = distanceByUser.get(s.userId) ?? 0
    const where = d < 1000 ? `${d} m` : `${(d / 1000).toFixed(1)} km`
    return {
      title: `ALERTE · ${firstName} a besoin d'aide`,
      body: `À ${where} de vous — يحتاج إلى مساعدة`,
      url: `/alerts/${alertId}`,
      tag: `alert-${alertId}`,
    }
  })
}
