import { NextResponse } from 'next/server'
import { handle, HttpError, requireUser } from '@/lib/server/session'
import {
  createProfile,
  getProfile,
  getStats,
  updateProfile,
} from '@/lib/server/profile'
import { profileSchema, profileUpdateSchema } from '@/lib/validation'
import { phoneToEmail } from '@/lib/phone'

export const GET = handle(async () => {
  const me = await requireUser()
  const [profile, stats] = await Promise.all([
    getProfile(me.id),
    getStats(me.id),
  ])
  if (!profile) throw new HttpError(404, 'no_profile')
  return NextResponse.json({ ...profile, stats })
})

/** Cree le profil apres l'inscription. Le telephone doit etre celui du compte. */
export const POST = handle(async (req: Request) => {
  const me = await requireUser()
  const input = profileSchema.parse(await req.json())
  if (phoneToEmail(input.phone) !== me.email) {
    throw new HttpError(400, 'phone_mismatch')
  }
  await createProfile(me.id, input)
  return NextResponse.json(await getProfile(me.id), { status: 201 })
})

export const PATCH = handle(async (req: Request) => {
  const me = await requireUser()
  const input = profileUpdateSchema.parse(await req.json())
  await updateProfile(me.id, input)
  return NextResponse.json(await getProfile(me.id))
})
