import { NextResponse } from 'next/server'
import { handle, HttpError, requireUser } from '@/lib/server/session'
import {
  createProfile,
  getProfile,
  getStats,
  updateProfile,
} from '@/lib/server/profile'
import { createProfileSchema, profileUpdateSchema } from '@/lib/validation'
import { consumeVerifiedToken } from '@/lib/server/phone-verification'
import { phoneToEmail } from '@/lib/phone'
import { isAdmin } from '@/lib/server/admin'

export const GET = handle(async () => {
  const me = await requireUser()
  const [profile, stats, admin] = await Promise.all([
    getProfile(me.id),
    getStats(me.id),
    isAdmin(me.id),
  ])
  if (!profile) throw new HttpError(404, 'no_profile')
  return NextResponse.json({ ...profile, stats, isAdmin: admin })
})

/** Cree le profil apres l'inscription. Le telephone doit etre celui du compte. */
export const POST = handle(async (req: Request) => {
  const me = await requireUser()
  const { verificationToken, ...input } = createProfileSchema.parse(
    await req.json(),
  )
  if (phoneToEmail(input.phone) !== me.email) {
    throw new HttpError(400, 'phone_mismatch')
  }
  await consumeVerifiedToken(input.phone, verificationToken)
  await createProfile(me.id, input)
  return NextResponse.json(await getProfile(me.id), { status: 201 })
})

export const PATCH = handle(async (req: Request) => {
  const me = await requireUser()
  const input = profileUpdateSchema.parse(await req.json())
  await updateProfile(me.id, input)
  return NextResponse.json(await getProfile(me.id))
})
