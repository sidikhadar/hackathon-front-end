import 'server-only'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { and, eq, gt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { profile, user, verification } from '@/lib/db/schema'
import { HttpError } from '@/lib/server/session'
import { phoneToEmail } from '@/lib/phone'

const RESEND_COOLDOWN_MS = 60 * 1000
const TOKEN_TTL_MS = 15 * 60 * 1000

const cooldownId = (phone: string) => `otp-cooldown:${phone}`
const verifiedId = (phone: string) => `phone-verified:${phone}`
const hash = (token: string) => createHash('sha256').update(token).digest('hex')

export async function assertPhoneAvailable(phone: string) {
  const [taken] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, phoneToEmail(phone)))
    .limit(1)
  const [usedInProfile] = await db
    .select({ id: profile.userId })
    .from(profile)
    .where(eq(profile.phone, phone))
    .limit(1)
  if (taken || usedInProfile) throw new HttpError(409, 'phone_taken')
}

/** Compte existant pour ce numero (reinitialisation du mot de passe). */
export async function findUserIdByPhone(phone: string) {
  const [found] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, phoneToEmail(phone)))
    .limit(1)
  if (!found) throw new HttpError(404, 'phone_unknown')
  return found.id
}

/** Bloque un nouvel envoi vers le meme numero pendant 60 secondes. */
export async function startCooldown(phone: string) {
  const now = new Date()
  const [active] = await db
    .select({ id: verification.id })
    .from(verification)
    .where(
      and(
        eq(verification.identifier, cooldownId(phone)),
        gt(verification.expiresAt, now),
      ),
    )
    .limit(1)
  if (active) throw new HttpError(429, 'too_many')
  await db.delete(verification).where(eq(verification.identifier, cooldownId(phone)))
  await db.insert(verification).values({
    id: randomUUID(),
    identifier: cooldownId(phone),
    value: '1',
    expiresAt: new Date(now.getTime() + RESEND_COOLDOWN_MS),
  })
}

/** Apres un code correct : jeton a usage unique prouvant que le numero est verifie. */
export async function issueVerifiedToken(phone: string) {
  const token = randomBytes(32).toString('base64url')
  await db.delete(verification).where(eq(verification.identifier, verifiedId(phone)))
  await db.insert(verification).values({
    id: randomUUID(),
    identifier: verifiedId(phone),
    value: hash(token),
    expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
  })
  return token
}

export async function consumeVerifiedToken(phone: string, token: string) {
  const used = await db
    .delete(verification)
    .where(
      and(
        eq(verification.identifier, verifiedId(phone)),
        eq(verification.value, hash(token)),
        gt(verification.expiresAt, new Date()),
      ),
    )
    .returning({ id: verification.id })
  if (used.length === 0) throw new HttpError(403, 'phone_not_verified')
}
