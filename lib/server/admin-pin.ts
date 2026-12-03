import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { HttpError } from '@/lib/server/session'

const COOKIE = 'admin_unlock'
const TTL_SECONDS = 15 * 60
const MAX_ATTEMPTS = 5
const LOCKOUT_MS = 15 * 60 * 1000

// Best-effort per-instance throttle; the attacker also needs a valid admin session.
const attempts = new Map<string, { count: number; until: number }>()

function secret() {
  const s = process.env.BETTER_AUTH_SECRET
  if (!s) throw new Error('BETTER_AUTH_SECRET missing')
  return s
}

function sign(value: string) {
  return createHmac('sha256', secret()).update(value).digest('base64url')
}

function safeEqual(a: string, b: string) {
  const ba = Buffer.from(sign(`cmp:${a}`))
  const bb = Buffer.from(sign(`cmp:${b}`))
  return timingSafeEqual(ba, bb)
}

export function verifyPin(userId: string, pin: string) {
  const expected = process.env.ADMIN_PIN
  if (!expected) throw new HttpError(503, 'pin_not_configured')

  const now = Date.now()
  const entry = attempts.get(userId)
  if (entry && entry.until > now) throw new HttpError(429, 'too_many_attempts')

  if (!safeEqual(pin, expected)) {
    const previous = entry && entry.until === 0 ? entry.count : 0
    const count = previous + 1
    attempts.set(userId, {
      count,
      until: count >= MAX_ATTEMPTS ? now + LOCKOUT_MS : 0,
    })
    throw new HttpError(403, 'invalid_pin')
  }
  attempts.delete(userId)
}

export async function setUnlockCookie(userId: string) {
  const exp = Math.floor(Date.now() / 1000) + TTL_SECONDS
  const payload = `${userId}.${exp}`
  const store = await cookies()
  store.set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/api/admin',
    maxAge: TTL_SECONDS,
  })
}

export async function clearUnlockCookie() {
  const store = await cookies()
  store.set(COOKIE, '', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/api/admin',
    maxAge: 0,
  })
}

/** 423 si le code PIN n'a pas ete saisi recemment par cet admin. */
export async function requireUnlocked(userId: string) {
  const raw = (await cookies()).get(COOKIE)?.value
  const parts = raw?.split('.') ?? []
  if (parts.length !== 3) throw new HttpError(423, 'locked')
  const [uid, exp, sig] = parts
  const payload = `${uid}.${exp}`
  const expected = Buffer.from(sign(payload))
  const given = Buffer.from(sig)
  if (
    expected.length !== given.length ||
    !timingSafeEqual(expected, given) ||
    uid !== userId ||
    Number(exp) * 1000 < Date.now()
  ) {
    throw new HttpError(423, 'locked')
  }
}
